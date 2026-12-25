#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { appendFile, mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fetchFigmaNode, figmaToken } from './source/api.mjs';
import { findTokens, projectDirectory, projectPrefix } from './source/projects.mjs';
import { compareTokens, unboundColors, updateTokenSource } from './source/tokens.mjs';
import { PROJECTS, updateProjects } from '../react-library/projects.mjs';
import { convertPayload } from './convert.mjs';

const nodeUrl = (fileKey, id) => `https://www.figma.com/design/${fileKey}/?node-id=${id.replace(':', '-')}`;
const valueText = (value) => typeof value === 'string' ? value : Object.values(value).join(' ');
const list = (items, empty) => items.length ? items.map((item) => `- ${item}`).join('\n') : empty;

export function assertConfig({ out, files }) {
  if (typeof out !== 'string' || !out) throw new Error('figma-sync.config.json: "out" is required');
  if (!Array.isArray(files) || !files.length) throw new Error('figma-sync.config.json: "files" must list at least one Figma file');
  const seen = new Set();
  for (const { fileKey, project, tokensOnly, strict } of files) {
    if (!/^[A-Za-z0-9]+$/.test(fileKey ?? '')) throw new Error(`figma-sync.config.json: "${fileKey}" is not a Figma file key. Copy the part after figma.com/design/ in the file URL.`);
    if (seen.has(fileKey)) throw new Error(`figma-sync.config.json: file ${fileKey} is listed twice`);
    seen.add(fileKey);
    if (project !== undefined && (typeof project !== 'string' || !project.trim())) throw new Error(`figma-sync.config.json: "project" of ${fileKey} must be a name`);
    if (tokensOnly && strict?.length) throw new Error(`figma-sync.config.json: ${fileKey} has "tokensOnly", so it has no "strict" components`);
  }
}

/** Two projects must not end up with the same folder or CSS prefix. */
function assertUniqueProjects(sources) {
  const projects = new Map();
  for (const { metadata } of sources) {
    const name = metadata.folder_name;
    if (!name) throw new Error(`Figma file "${metadata.name}" has no project; move it into a Figma project or set "project" in figma-sync.config.json`);
    const other = projects.get(projectPrefix(name));
    if (other && other !== name) throw new Error(`Figma projects "${other}" and "${name}" get the same CSS prefix "${projectPrefix(name)}". Rename one of them in Figma.`);
    projects.set(projectPrefix(name), name);
  }
}

async function syncFile({ root, out, fileKey, strict = [], tokensOnly = false, payload, metadata, projectFiles }) {
  const { path, source, previousPath } = await findTokens(root, metadata.folder_name, projectFiles);
  const comparison = compareTokens(JSON.parse(source ?? '{}'), payload.document, fileKey, payload.styles);
  const nextSource = source && updateTokenSource(source, comparison.changes);
  const { nodes, failures, warnings, changes: breaking } = tokensOnly ? { nodes: [], failures: [], warnings: [], changes: [] } : await convertPayload({
    payload,
    metadata,
    figma: { fileKey },
    out: resolve(root, out),
    strictNames: strict,
    tokens: JSON.parse(nextSource ?? '{}'),
    skipFailures: true,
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
    ...comparison, nodes, failures, warnings, breaking, unbound: [...colors.values()], fileKey,
    projectName: metadata.folder_name, fileName: metadata.name,
    tokenFile: `design-data/${projectDirectory(metadata.folder_name)}/tokens.json`,
  };
}

/**
 * Update the tokens and every generated component of each source { fileKey, strict, tokensOnly, payload, metadata }.
 * With tokensOnly the components of that file are left out.
 * others are registered files { fileKey, metadata } that this run leaves alone but must not clash with.
 */
export async function syncFigma({ root, out, sources, others = [] }) {
  const known = [...others, ...sources];
  assertUniqueProjects(known);
  const results = [];
  // One at a time, because files of the same project share their tokens.
  for (const source of sources) {
    const projectFiles = known.filter(({ metadata }) => metadata.folder_name === source.metadata.folder_name).map(({ fileKey }) => fileKey);
    try {
      results.push(await syncFile({ root, out, projectFiles, ...source }));
    } catch (error) {
      throw new Error(`${source.metadata.folder_name} / ${source.metadata.name}: ${error.message}`, { cause: error });
    }
  }
  return results;
}

function fileSummary({ projectName, fileName, fileKey, tokenFile, changes, unused, unregistered, nodes, unbound, failures, warnings, breaking }) {
  return `## ${projectName} / ${fileName}

### 변환하지 못한 컴포넌트

나머지는 정상적으로 동기화했다. 이미 있던 컴포넌트는 이전 결과를 유지하고, 새 컴포넌트는 만들지 않는다. Figma에서 고친 뒤 다시 동기화한다.

${list(failures.map(({ node, message }) => `[${node.name} \`${node.id}\`](${nodeUrl(fileKey, node.id)}): ${message.replaceAll('\n', ' ')}`), '없음')}

### 이미 사용 중인 앱에 영향을 주는 변경

${list(breaking.map(({ component, message }) => `${component}: ${message}`), '없음')}

### Figma와 다르게 나오는 부분

${list(warnings.map(({ component, node, message }) => `${component}${node === component ? '' : ` → ${node}`}: ${message}`), '없음')}

### 토큰 변경

${list(changes.map(({ name, value, next }) => `\`${name}\`: \`${valueText(value)}\` → \`${valueText(next)}\``), '없음')}

### 원본 노드

${list(nodes.map(({ id, name, type }) => `[${name} \`${id}\`](${nodeUrl(fileKey, id)}) ${type}`), '없음')}

### 확인할 점

**등록되지 않은 Variable·스타일** (토큰으로 옮기지 않음. \`${tokenFile}\`에 이름을 붙여 등록)

${list(unregistered.map(({ id, style, value, node }) => `${style ? `${style} ` : ''}\`${id}\` = \`${valueText(value)}\`: ${node}`), '없음')}

**Variable이나 스타일에 연결되지 않은 색** (토큰이 아닌 고정 색)

${list(unbound.map(({ node, value }) => `${node}: \`${value}\``), '없음')}

**Figma 레이어에서 값을 확인하지 못한 토큰** (기존 값 유지)

${list(unused.map(({ name, value }) => `\`${name}\`: \`${valueText(value)}\``), '없음')}
`;
}

export function syncSummary(results, files) {
  return `## 변경 파일

${list(files.map((file) => `\`${file}\``), '없음')}

${results.map(fileSummary).join('\n')}`;
}

/** One line for the run page and the Storybook button, or null when nothing needs attention. */
export function attention(results) {
  const count = (key) => results.reduce((sum, result) => sum + result[key].length, 0);
  const parts = [['변환하지 못한 컴포넌트', 'failures'], ['앱에 영향을 주는 변경', 'breaking'], ['Figma와 다르게 나오는 부분', 'warnings']]
    .filter(([, key]) => count(key)).map(([label, key]) => `${label} ${count(key)}개`);
  return parts.length ? parts.join(', ') : null;
}

const configText = (config) => `${JSON.stringify(config, null, 2)}\n`;

/** Register a file for later syncs. */
export function addFile(config, fileKey) {
  if (config.files.some((file) => file.fileKey === fileKey)) throw new Error(`Figma file ${fileKey} is already registered`);
  const next = { ...config, files: [...config.files, { fileKey }] };
  assertConfig(next);
  return next;
}

/** Figma gives no project for a file in drafts, or in a project that the token cannot see. */
const withProject = (metadata, project) => ({ ...metadata, folder_name: metadata.folder_name || project });

async function readFigma(fileKey, token, paths) {
  try {
    return await Promise.all(paths.map((path) => fetchFigmaNode(`https://api.figma.com/v1/files/${fileKey}${path}`, token)));
  } catch (error) {
    throw new Error(`Cannot read Figma file ${fileKey}: ${error.message}`, { cause: error });
  }
}

async function main() {
  const root = resolve(import.meta.dirname, '../..');
  const configPath = resolve(root, 'figma-sync.config.json');
  const registered = JSON.parse(await readFile(configPath, 'utf8'));
  assertConfig(registered);
  // With a file to add, convert only that file, so its pull request has no unrelated design changes.
  const added = process.env.FIGMA_ADD_FILE?.trim() || null;
  const config = added ? addFile(registered, added) : registered;
  const token = figmaToken();
  const [sources, others] = await Promise.all([
    Promise.all(config.files.filter(({ fileKey }) => !added || fileKey === added).map(async ({ fileKey, strict, tokensOnly, project }) => {
      const [payload, metadata] = await readFigma(fileKey, token, ['', '/meta']);
      return { fileKey, strict, tokensOnly, payload, metadata: withProject(metadata.file, project) };
    })),
    Promise.all(config.files.filter(({ fileKey }) => added && fileKey !== added).map(async ({ fileKey, project }) => {
      const [metadata] = await readFigma(fileKey, token, ['/meta']);
      return { fileKey, metadata: withProject(metadata.file, project) };
    })),
  ]);
  const results = await syncFigma({ root, out: config.out, sources, others });
  if (added) await writeFile(configPath, configText(config));
  // A project that was just added gets the React components too.
  await updateProjects(root);
  const paths = ['design-data', 'figma-sync.config.json', config.out, PROJECTS];
  const files = execFileSync('git', ['-c', 'core.quotePath=false', 'status', '--porcelain', '--untracked-files=all', '--no-renames', '--', ...paths], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(Boolean).map((line) => line.slice(3));
  const summary = syncSummary(results, files);
  if (process.env.FIGMA_SYNC_SUMMARY) {
    await mkdir(dirname(process.env.FIGMA_SYNC_SUMMARY), { recursive: true });
    await writeFile(process.env.FIGMA_SYNC_SUMMARY, summary);
    if (added) {
      const { fileKey, projectName, fileName } = results[0];
      await writeFile(resolve(dirname(process.env.FIGMA_SYNC_SUMMARY), 'added.json'), JSON.stringify({ fileKey, projectName, fileName }));
    }
  }
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${files.length > 0}\n`);
  console.log(`\n${summary}`);
  const notice = attention(results);
  if (notice && process.env.GITHUB_ACTIONS) console.log(`::warning title=Figma sync::${notice}`);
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
