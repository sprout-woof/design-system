#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { appendFile, mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fetchFigmaNode, figmaToken } from './figma/api.mjs';
import { findTokens, projectDirectory, projectPrefix } from './figma/projects.mjs';
import { compareTokens, unboundColors, updateTokenSource } from './figma/tokens.mjs';
import { convertPayload } from './figma-to-react.mjs';

const nodeUrl = (fileKey, id) => `https://www.figma.com/design/${fileKey}/?node-id=${id.replace(':', '-')}`;
const list = (items, empty) => items.length ? items.map((item) => `- ${item}`).join('\n') : empty;

export function assertConfig({ out, files }) {
  if (typeof out !== 'string' || !out) throw new Error('figma-sync.config.json: "out" is required');
  if (!Array.isArray(files) || !files.length) throw new Error('figma-sync.config.json: "files" must list at least one Figma file');
  const seen = new Set();
  for (const { fileKey } of files) {
    if (!/^[A-Za-z0-9]+$/.test(fileKey ?? '')) throw new Error(`figma-sync.config.json: "${fileKey}" is not a Figma file key. Copy the part after figma.com/design/ in the file URL.`);
    if (seen.has(fileKey)) throw new Error(`figma-sync.config.json: file ${fileKey} is listed twice`);
    seen.add(fileKey);
  }
}

/** Two projects must not end up with the same folder or CSS prefix. */
function assertUniqueProjects(sources) {
  const projects = new Map();
  for (const { metadata } of sources) {
    const name = metadata.folder_name;
    if (!name) throw new Error(`Figma file "${metadata.name}" has no project; move it into a Figma project`);
    const other = projects.get(projectPrefix(name));
    if (other && other !== name) throw new Error(`Figma projects "${other}" and "${name}" get the same CSS prefix "${projectPrefix(name)}". Rename one of them in Figma.`);
    projects.set(projectPrefix(name), name);
  }
}

async function syncFile({ root, out, fileKey, strict = [], payload, metadata, projectFiles }) {
  const { path, source, previousPath } = await findTokens(root, metadata.folder_name, projectFiles);
  const comparison = compareTokens(JSON.parse(source ?? '{}'), payload.document, fileKey);
  const nextSource = source && updateTokenSource(source, comparison.changes);
  const nodes = await convertPayload({
    payload,
    metadata,
    figma: { fileKey },
    out: resolve(root, out),
    strictNames: strict,
    tokens: JSON.parse(nextSource ?? '{}'),
  });
  if (nextSource !== null && (previousPath || nextSource !== source)) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, nextSource);
  }
  if (previousPath) {
    await rm(previousPath);
    await rmdir(dirname(previousPath)).catch((error) => { if (!['ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error; });
  }
  const colors = new Map(nodes.flatMap(unboundColors).map((item) => [item.node, item]));
  return {
    ...comparison, nodes, unbound: [...colors.values()], fileKey,
    projectName: metadata.folder_name, fileName: metadata.name,
    tokenFile: `design-data/${projectDirectory(metadata.folder_name)}/tokens.json`,
  };
}

/** Update the tokens and every generated component of each registered Figma file. Sources are { fileKey, strict, payload, metadata }. */
export async function syncFigma({ root, out, sources }) {
  assertUniqueProjects(sources);
  const results = [];
  // One at a time, because files of the same project share their tokens.
  for (const source of sources) {
    const projectFiles = sources.filter(({ metadata }) => metadata.folder_name === source.metadata.folder_name).map(({ fileKey }) => fileKey);
    try {
      results.push(await syncFile({ root, out, projectFiles, ...source }));
    } catch (error) {
      throw new Error(`${source.metadata.folder_name} / ${source.metadata.name}: ${error.message}`, { cause: error });
    }
  }
  return results;
}

function fileSummary({ projectName, fileName, fileKey, tokenFile, changes, unused, unregistered, nodes, unbound }) {
  return `## ${projectName} / ${fileName}

### 토큰 변경

${list(changes.map(({ name, value, next }) => `\`${name}\`: \`${value}\` → \`${next}\``), '없음')}

### 원본 노드

${list(nodes.map(({ id, name, type }) => `[${name} \`${id}\`](${nodeUrl(fileKey, id)}) ${type}`), '없음')}

### 확인할 점

**등록되지 않은 Variable** (토큰으로 옮기지 않음. \`${tokenFile}\`에 이름을 붙여 등록)

${list(unregistered.map(({ variableId, value, node }) => `\`${variableId}\` = \`${value}\`: ${node}`), '없음')}

**Variable에 연결되지 않은 색** (토큰이 아닌 고정 색)

${list(unbound.map(({ node, value }) => `${node}: \`${value}\``), '없음')}

**Figma 레이어에서 값을 확인하지 못한 토큰** (기존 값 유지)

${list(unused.map(({ name, value }) => `\`${name}\`: \`${value}\``), '없음')}
`;
}

export function syncSummary(results, files) {
  return `## 변경 파일

${list(files.map((file) => `\`${file}\``), '없음')}

${results.map(fileSummary).join('\n')}`;
}

async function main() {
  const root = resolve(import.meta.dirname, '..');
  const config = JSON.parse(await readFile(resolve(root, 'figma-sync.config.json'), 'utf8'));
  assertConfig(config);
  const token = figmaToken();
  const sources = await Promise.all(config.files.map(async ({ fileKey, strict }) => {
    try {
      const [payload, metadata] = await Promise.all(['', '/meta'].map((path) =>
        fetchFigmaNode(`https://api.figma.com/v1/files/${fileKey}${path}`, token)));
      return { fileKey, strict, payload, metadata: metadata.file };
    } catch (error) {
      throw new Error(`Cannot read Figma file ${fileKey}: ${error.message}`, { cause: error });
    }
  }));
  const results = await syncFigma({ root, out: config.out, sources });
  const paths = ['design-data', config.out];
  const files = execFileSync('git', ['-c', 'core.quotePath=false', 'status', '--porcelain', '--untracked-files=all', '--no-renames', '--', ...paths], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(Boolean).map((line) => line.slice(3));
  const summary = syncSummary(results, files);
  if (process.env.FIGMA_SYNC_SUMMARY) {
    await mkdir(dirname(process.env.FIGMA_SYNC_SUMMARY), { recursive: true });
    await writeFile(process.env.FIGMA_SYNC_SUMMARY, summary);
  }
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${files.length > 0}\n`);
  console.log(`\n${summary}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(async (error) => {
    console.error(error.message);
    if (process.env.GITHUB_ACTIONS) {
      // One annotation carries the failing node and property to the run page and the Storybook button.
      const escaped = error.message.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
      console.log(`::error title=Figma sync::${escaped}`);
    }
    process.exitCode = 1;
  });
}
