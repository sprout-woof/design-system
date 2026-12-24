import { execFile } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { promisify } from 'node:util';
import { ADD, FILES, LIST, REPOSITORY, REQUEST_STATE, START, STATE, WORKFLOW, WORKFLOW_URL, type SyncState } from './constants.ts';
import { listFiles } from './projects.ts';

interface Channel {
  on(event: string, listener: (value?: unknown) => void): void;
  emit(event: string, value: unknown): void;
}
interface Annotation { annotation_level: string; title: string | null; message: string }
interface Job { databaseId: number; name: string; conclusion: string }
export type RunGh = (args: string[]) => Promise<string>;

const run = promisify(execFile);
const gh: RunGh = async (args) => (await run('gh', args)).stdout.trim();
const POLL_MS = 4000;
const TIMEOUT_MS = 15 * 60 * 1000;

function describe(error: unknown) {
  const { code, stderr, message } = error as { code?: string; stderr?: string; message?: string };
  if (code === 'ENOENT') return 'GitHub CLI(gh)가 필요합니다. 설치한 뒤 gh auth login을 실행하세요.';
  return stderr?.trim() || message || String(error);
}

/** Start the workflow with the developer's own gh login and follow it to its result. With fileKey it adds that Figma file. */
export async function runSync(runGh: RunGh, update: (state: SyncState) => void, pollMs = POLL_MS, fileKey?: string) {
  let url = WORKFLOW_URL;
  try {
    update({ status: 'running', url });
    const started = await runGh(['workflow', 'run', WORKFLOW, '--repo', REPOSITORY, ...(fileKey ? ['-f', `file_key=${fileKey}`] : [])]);
    const id = started.match(/\/actions\/runs\/(\d+)/)?.[1];
    if (!id) throw new Error('실행 번호를 확인하지 못했습니다. gh를 최신 버전으로 올리거나 GitHub에서 결과를 확인하세요.');
    url = `https://github.com/${REPOSITORY}/actions/runs/${id}`;
    update({ status: 'running', url });

    const deadline = Date.now() + TIMEOUT_MS;
    let result: { status: string; conclusion: string; jobs: Job[] };
    do {
      if (Date.now() > deadline) throw new Error('15분 안에 끝나지 않았습니다. GitHub에서 결과를 확인하세요.');
      await wait(pollMs);
      result = JSON.parse(await runGh(['run', 'view', id, '--repo', REPOSITORY, '--json', 'status,conclusion,jobs']));
    } while (result.status !== 'completed');

    const annotations = async (job: Job): Promise<Annotation[]> =>
      JSON.parse(await runGh(['api', `repos/${REPOSITORY}/check-runs/${job.databaseId}/annotations`]));
    if (result.conclusion !== 'success') {
      const failed = result.jobs.find((job) => job.conclusion === 'failure');
      const errors = failed ? (await annotations(failed)).filter((item) => item.annotation_level === 'failure') : [];
      const reason = errors.find((item) => item.title === 'Figma sync') ?? errors[0];
      update({ status: 'failed', message: reason?.message ?? `실행 결과: ${result.conclusion}`, url });
      return;
    }
    const convert = result.jobs.find((job) => job.name === 'convert');
    const warning = convert && (await annotations(convert)).find((item) => item.annotation_level === 'warning' && item.title === 'Figma sync');
    const attention = warning ? { message: warning.message } : {};
    const published = result.jobs.find((job) => job.name === 'pull-request' && job.conclusion === 'success');
    if (!published) { update({ status: 'unchanged', url, ...attention }); return; }
    const pull = (await annotations(published)).find((item) => item.title === 'Figma sync PR');
    update({ status: 'opened', url: pull?.message ?? url, ...attention });
  } catch (error) {
    update({ status: 'failed', message: describe(error), url });
  }
}

export function registerFigmaSync(channel: Channel, runGh: RunGh = gh, list = listFiles) {
  let state: SyncState = { status: 'idle' };
  const update = (next: SyncState) => { state = next; channel.emit(STATE, state); };
  channel.on(REQUEST_STATE, () => channel.emit(STATE, state));
  channel.on(START, () => { if (state.status !== 'running') void runSync(runGh, update); });
  channel.on(LIST, async (address) => channel.emit(FILES, await list(address)));
  channel.on(ADD, (fileKey) => {
    if (state.status === 'running' || typeof fileKey !== 'string' || !/^[A-Za-z0-9]+$/.test(fileKey)) return;
    void runSync(runGh, update, POLL_MS, fileKey);
  });
}
