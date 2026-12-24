import { readFile } from 'node:fs/promises';
import { fetchFigmaNode, figmaToken } from '../../scripts/figma/source/api.mjs';
import type { FigmaFile, FileList } from './constants.ts';

export type ReadFigma = (path: string) => Promise<any>;
interface Folder { id: string; name: string }

const API = 'https://api.figma.com';
const BATCH = 5;
const readFigma: ReadFigma = (path) => fetchFigmaNode(`${API}${path}`, figmaToken());
const readRegistered = async (): Promise<string[]> =>
  JSON.parse(await readFile(new URL('../../figma-sync.config.json', import.meta.url), 'utf8')).files.map((file: { fileKey: string }) => file.fileKey);

/** Accept the address of a Figma team page or of a design file. */
export function parseAddress(address: string): { teamId: string } | { fileKey: string } {
  let url: URL | undefined;
  try { url = new URL(address.trim()); } catch { /* reported below */ }
  if (url && /^(www\.)?figma\.com$/.test(url.hostname)) {
    const teamId = url.pathname.match(/\/team\/(\d+)/)?.[1];
    if (teamId) return { teamId };
    const fileKey = url.pathname.match(/^\/(?:design|file)\/([A-Za-z0-9]+)/)?.[1];
    if (fileKey) return { fileKey };
  }
  throw new Error('Figma 팀 페이지 주소(…/team/숫자…)나 디자인 파일 주소(figma.com/design/…)를 붙여넣으세요.');
}

function explain(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('HTTP 403')) return 'Figma가 접근을 거절했습니다. 토큰에 folders:read 권한이 있는지, 토큰을 만든 계정이 이 팀이나 파일을 볼 수 있는지 확인하세요.';
  if (message.includes('HTTP 404')) return 'Figma에서 이 팀이나 파일을 찾지 못했습니다. 주소를 확인하세요.';
  if (message.includes('HTTP 429')) return 'Figma 요청이 너무 많습니다. 잠시 뒤 다시 시도하세요.';
  return message;
}

/** Visit folders level by level, a few at a time to stay under Figma's rate limit. */
async function teamFiles(teamId: string, read: ReadFigma) {
  const files: Omit<FigmaFile, 'registered'>[] = [];
  let level: Folder[] = (await read(`/v2/teams/${teamId}/folders`)).folders;
  while (level.length) {
    const next: Folder[] = [];
    for (let start = 0; start < level.length; start += BATCH) {
      await Promise.all(level.slice(start, start + BATCH).map(async ({ id, name }) => {
        const folder = encodeURIComponent(id);
        const [content, children] = await Promise.all([read(`/v2/folders/${folder}/files`), read(`/v2/folders/${folder}/folders`)]);
        files.push(...content.files.map((file: { key: string; name: string }) => ({ key: file.key, name: file.name, project: name })));
        next.push(...children.folders);
      }));
    }
    level = next;
  }
  return files.sort((a, b) => a.project.localeCompare(b.project) || a.name.localeCompare(b.name));
}

/** List the files behind an address. Runs in the Storybook server, so the Figma token never reaches the browser. */
export async function listFiles(address: unknown, read: ReadFigma = readFigma, registered = readRegistered): Promise<FileList> {
  try {
    const target = parseAddress(String(address));
    const known = new Set(await registered());
    let files: Omit<FigmaFile, 'registered'>[];
    if ('teamId' in target) {
      files = await teamFiles(target.teamId, read);
      if (!files.length) throw new Error('이 팀에서 볼 수 있는 파일이 없습니다.');
    } else {
      const { file } = await read(`/v1/files/${target.fileKey}/meta`);
      if (!file.folder_name) throw new Error('이 파일은 Figma 프로젝트에 들어 있지 않습니다. 프로젝트로 옮긴 뒤 다시 시도하세요.');
      files = [{ key: target.fileKey, name: file.name, project: file.folder_name }];
    }
    return { status: 'ready', files: files.map((file) => ({ ...file, registered: known.has(file.key) })) };
  } catch (error) {
    return { status: 'failed', message: explain(error) };
  }
}
