import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { LIBRARY, ROOT } from './files.mjs';

const run = promisify(execFile);
const PATHS = [LIBRARY, 'package.json', 'pnpm-lock.yaml'];
const ISSUE = 'React 컴포넌트 변경 반영';
const runGh = async (args) => (await run('gh', args)).stdout.trim();

/**
 * Open a pull request with the React components of this working copy, or refresh the open one.
 * The commit is built in a separate index, so the branch, the staged changes and the files stay as they are.
 * Returns the address of the pull request, or null when there is nothing to publish.
 */
export async function publishLibrary({ repository, root = ROOT, gh = runGh }) {
  const temporary = await mkdtemp(join(tmpdir(), 'react-library-'));
  const env = { ...process.env, GIT_INDEX_FILE: join(temporary, 'index') };
  // Not trimmed: a patch needs its last line break.
  const raw = async (...args) => (await run('git', args, { cwd: root, env, maxBuffer: 64 * 1024 * 1024 })).stdout;
  const git = async (...args) => (await raw(...args)).trim();
  try {
    await git('fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main');
    const main = await git('rev-parse', 'origin/main');
    const base = await git('merge-base', 'HEAD', main);
    await git('read-tree', base);
    await git('add', '--all', '--', ...PATHS);
    const patch = await raw('diff', '--cached', '--binary', base);
    if (!patch) return null;
    const manifest = async (revision) => JSON.parse(await git('show', `${revision}:package.json`));
    const [before, after] = await Promise.all([manifest(base), manifest('')]);
    const rest = ({ devDependencies, ...others }) => JSON.stringify(others);
    if (rest(before) !== rest(after)) throw new Error('package.json에 React 컴포넌트와 관계없는 변경이 있습니다. 따로 올리거나 되돌린 뒤 다시 시도하세요.');

    await git('read-tree', main);
    const file = join(temporary, 'changes.patch');
    await writeFile(file, patch);
    await git('apply', '--cached', '--3way', file).catch(() => {
      throw new Error('main의 최신 변경과 겹칩니다. main을 받아 합친 뒤 다시 시도하세요.');
    });
    const tree = await git('write-tree');
    if (tree === await git('rev-parse', `${main}^{tree}`)) return null;
    const names = (await git('diff', '--cached', '--name-only', main, '--', LIBRARY)).split('\n').filter(Boolean);

    const open = JSON.parse(await gh(['issue', 'list', '--repo', repository, '--state', 'open', '--search', `"${ISSUE}" in:title`, '--json', 'number,title']));
    const number = open.find(({ title }) => title === ISSUE)?.number ?? Number((await gh(['issue', 'create', '--repo', repository, '--title', ISSUE, '--body',
      '## 목적\nStorybook에서 추가하거나 고친 React 컴포넌트를 저장소에 반영한다.\n\n## 변경 범위\n- `examples/react`와 필요한 npm 패키지\n\n## 완료 조건\n- Storybook에서 모양을 확인하고 PR을 병합한다.'])).match(/\/issues\/(\d+)/)?.[1]);
    if (!number) throw new Error('이슈 번호를 확인하지 못했습니다. GitHub에서 확인하세요.');
    const branch = `${number}-react-library`;
    const title = `feat(react): update React components (#${number})`;

    const remote = (await git('ls-remote', '--heads', 'origin', `refs/heads/${branch}`)).split(/\s/)[0];
    if (remote) {
      await git('fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`);
      const subjects = (await git('log', '--format=%s', `${main}..${remote}`)).split('\n').filter(Boolean);
      if (subjects.some((subject) => subject !== title)) throw new Error(`${branch} 브랜치에 직접 만든 커밋이 있습니다. 그 PR을 먼저 병합하거나 닫으세요.`);
    }
    if (!remote || await git('rev-parse', `${remote}^{tree}`) !== tree || await git('rev-parse', `${remote}^`) !== main) {
      const commit = await git('commit-tree', tree, '-p', main, '-m', title);
      await git('push', '--quiet', `--force-with-lease=refs/heads/${branch}:${remote}`, 'origin', `${commit}:refs/heads/${branch}`);
    }

    const [existing] = JSON.parse(await gh(['pr', 'list', '--repo', repository, '--state', 'open', '--head', branch, '--json', 'url']));
    const body = `Storybook에서 추가하거나 고친 React 컴포넌트입니다.\n\n## 변경 파일\n${names.map((name) => `- \`${name}\``).join('\n') || '- 없음 (패키지만 변경)'}\n\n## 병합 전 확인\n- Storybook에서 모양을 확인한다.\n\nCloses #${number}`;
    if (existing) {
      await gh(['pr', 'edit', existing.url, '--repo', repository, '--body', body]);
      return existing.url;
    }
    return await gh(['pr', 'create', '--repo', repository, '--base', 'main', '--head', branch, '--title', title, '--body', body]);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}
