#!/usr/bin/env node
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fetchFigmaNode, figmaToken } from './figma/api.mjs';
import { layoutIssues } from './figma/layout.mjs';
import { parseFigmaUrl, selectNodes } from './figma/nodes.mjs';
import { convertNode } from './figma/react.mjs';
import { tokenVariables } from './figma/tokens.mjs';
import { tokenIssues } from './figma/validation.mjs';

function options(args) {
  const result = {};
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i];
    if (key === '--strict-layout' || key === '--strict-design') {
      result[key.slice(2)] = true;
      continue;
    }
    if (!key?.startsWith('--') || !args[i + 1]) throw new Error(`Invalid argument: ${key ?? ''}`);
    result[key.slice(2)] = args[++i];
  }
  if (!result.input && !result.url) throw new Error('Pass --input file.json or --url Figma_URL');
  if (!result.out) throw new Error('Pass --out output_directory');
  return result;
}

async function loadPayload(args, figma) {
  if (args.input) return { payload: JSON.parse(await readFile(resolve(args.input), 'utf8')), staleId: false };
  const token = figmaToken();
  const endpoint = figma.nodeId
    ? `https://api.figma.com/v1/files/${figma.fileKey}/nodes?ids=${encodeURIComponent(figma.nodeId)}`
    : `https://api.figma.com/v1/files/${figma.fileKey}`;
  let payload = await fetchFigmaNode(endpoint, token);
  let staleId = false;
  if (figma.nodeId && !payload.nodes?.[figma.nodeId]?.document) {
    staleId = true;
    payload = await fetchFigmaNode(`https://api.figma.com/v1/files/${figma.fileKey}`, token);
  }
  return { payload, staleId };
}

async function main() {
  const args = options(process.argv.slice(2));
  const figma = args.url ? parseFigmaUrl(args.url) : null;
  const sourceFileKey = figma?.fileKey ?? null;
  const { payload, staleId } = await loadPayload(args, figma);
  const nodes = selectNodes(payload, figma?.nodeId, args.name, staleId);
  const tokens = JSON.parse(await readFile(new URL('../design-data/tokens.json', import.meta.url), 'utf8'));
  const tokenOutput = tokenVariables(tokens);
  if (args['strict-layout'] || args['strict-design']) {
    const issues = nodes.flatMap((node) => [
      ...layoutIssues(node, tokenOutput.variables),
      ...(args['strict-design'] ? tokenIssues(node, tokenOutput.variables) : []),
    ]);
    if (issues.length) throw new Error(`Design validation failed (${issues.length} issue${issues.length === 1 ? '' : 's'}):\n${issues.map((issue) => `- ${issue}`).join('\n')}`);
  }
  const results = nodes.map((node) => ({ node, ...convertNode(node, tokenOutput.variables, false, sourceFileKey) }));
  if (new Set(results.map((result) => result.name)).size !== results.length) {
    throw new Error('Multiple components have the same generated name; use --name to select one');
  }
  const directory = resolve(args.out);
  await mkdir(directory, { recursive: true });
  await Promise.all(results.flatMap(({ name, tsx, css }) => [
    writeFile(resolve(directory, `${name}.tsx`), tsx),
    writeFile(resolve(directory, `${name}.css`), css),
  ]));
  await writeFile(resolve(directory, 'tokens.css'), tokenOutput.css);
  await writeFile(resolve(directory, 'manifest.json'), JSON.stringify(results.map(({ node, name }) => ({
    original_id: node.id,
    ...(sourceFileKey ? { source_url: `https://www.figma.com/design/${sourceFileKey}/?node-id=${node.id.replace(':', '-')}` } : {}),
    type: node.type,
    name: node.name,
    output: `${name}.tsx`,
  })), null, 2) + '\n');
  for (const { node, name } of results) console.log(`Generated ${basename(directory)}/${name}.tsx and .css from ${node.type} ${node.id}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
