#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fetchFigmaNode, figmaToken } from './figma/api.mjs';
import { compareTokens, unboundColors, updateTokenSource } from './figma/tokens.mjs';
import { convertPayload } from './figma-to-react.mjs';

const nodeUrl = (fileKey, id) => `https://www.figma.com/design/${fileKey}/?node-id=${id.replace(':', '-')}`;
const list = (items, empty) => items.length ? items.map((item) => `- ${item}`).join('\n') : empty;

/** Update tokens.json and every configured target from one Figma file payload. */
export async function syncFigma({ root, config, payload, metadata }) {
  const tokenPath = resolve(root, 'design-data/tokens.json');
  const source = await readFile(tokenPath, 'utf8');
  const comparison = compareTokens(JSON.parse(source), payload.document);
  const nextSource = updateTokenSource(source, comparison.changes);
  const tokens = JSON.parse(nextSource);
  const nodes = new Map();
  for (const target of config.targets) {
    try {
      const converted = await convertPayload({
        payload,
        metadata: target.nodes ? null : metadata,
        figma: { fileKey: config.fileKey, nodeId: target.node },
        nodeIds: target.nodes,
        name: target.name,
        out: resolve(root, target.out),
        projectName: config.projectName,
        strictDesign: target.strict,
        tokens,
      });
      for (const node of converted) nodes.set(node.id, node);
    } catch (error) {
      throw new Error(`${target.out}: ${error.message}`, { cause: error });
    }
  }
  if (nextSource !== source) await writeFile(tokenPath, nextSource);
  const colors = new Map([...nodes.values()].flatMap(unboundColors).map((item) => [item.node, item]));
  return { ...comparison, nodes: [...nodes.values()], unbound: [...colors.values()] };
}

export function syncSummary({ changes, unused, unregistered, nodes, unbound }, files, fileKey) {
  return `## 토큰 변경

${list(changes.map(({ name, value, next }) => `\`${name}\`: \`${value}\` → \`${next}\``), '없음')}

## 변경 파일

${list(files.map((file) => `\`${file}\``), '없음')}

## 원본 노드

${list(nodes.map(({ id, name, type }) => `[${name} \`${id}\`](${nodeUrl(fileKey, id)}) ${type}`), '없음')}

## 확인할 점

**등록되지 않은 Variable** (토큰으로 옮기지 않음)

${list(unregistered.map(({ variableId, value, node }) => `\`${variableId}\` = \`${value}\`: ${node}`), '없음')}

**Variable에 연결되지 않은 색** (토큰이 아닌 고정 색)

${list(unbound.map(({ node, value }) => `${node}: \`${value}\``), '없음')}

**Figma 레이어에서 값을 확인하지 못한 토큰** (기존 값 유지)

${list(unused.map(({ name, value }) => `\`${name}\`: \`${value}\``), '없음')}
`;
}

async function main() {
  const root = resolve(import.meta.dirname, '..');
  const config = JSON.parse(await readFile(resolve(root, 'figma-sync.config.json'), 'utf8'));
  const token = figmaToken();
  const [payload, metadata] = await Promise.all(['', '/meta'].map((path) =>
    fetchFigmaNode(`https://api.figma.com/v1/files/${config.fileKey}${path}`, token)));
  const result = await syncFigma({ root, config, payload, metadata: metadata.file });
  const paths = ['design-data/tokens.json', ...config.targets.map(({ out }) => out)];
  const files = execFileSync('git', ['-c', 'core.quotePath=false', 'status', '--porcelain', '--untracked-files=all', '--no-renames', '--', ...paths], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(Boolean).map((line) => line.slice(3));
  const summary = syncSummary(result, files, config.fileKey);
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
