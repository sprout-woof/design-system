#!/usr/bin/env node
import { readFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fetchFigmaNode, figmaToken } from './figma/api.mjs';
import { layoutIssues } from './figma/layout.mjs';
import { hasNode, parseFigmaUrl, selectNodes } from './figma/nodes.mjs';
import { convertNode } from './figma/react.mjs';
import { tokenVariables } from './figma/tokens.mjs';
import { tokenIssues } from './figma/validation.mjs';
import { mergeStoryManifest, obsoleteStoryFiles, pageForNode, storyOutputs, storySource } from './figma/source.mjs';
import { canReuseComponent } from './figma/reuse.mjs';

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
    ? `https://api.figma.com/v1/files/${figma.fileKey}?ids=${encodeURIComponent(figma.nodeId)}`
    : `https://api.figma.com/v1/files/${figma.fileKey}`;
  let payload = await fetchFigmaNode(endpoint, token);
  let staleId = false;
  if (figma.nodeId && !hasNode(payload, figma.nodeId)) {
    staleId = true;
    payload = await fetchFigmaNode(`https://api.figma.com/v1/files/${figma.fileKey}`, token);
  }
  const metadata = await fetchFigmaNode(`https://api.figma.com/v1/files/${figma.fileKey}/meta`, token);
  return { payload, staleId, metadata: metadata.file };
}

function directoryName(name) {
  const value = name.normalize('NFKC').replace(/[/\\]/g, '-').replace(/[^\p{L}\p{N}._ -]/gu, '').trim();
  if (!value || value === '.' || value === '..') throw new Error('Figma project name cannot be used as a directory');
  return value;
}

async function main() {
  const args = options(process.argv.slice(2));
  const figma = args.url ? parseFigmaUrl(args.url) : null;
  const liveSource = Boolean(figma && !args.input);
  const sourceFileKey = figma?.fileKey ?? null;
  const { payload, staleId, metadata } = await loadPayload(args, figma);
  const projectName = liveSource ? args['project-name'] ?? metadata?.folder_name : null;
  if (liveSource && !projectName) throw new Error('Figma file has no project folder; pass --project-name or move it into a folder');
  if (liveSource && !metadata?.name) throw new Error('Figma file metadata has no file name');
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
  const componentById = new Map(results.filter(({ node }) => node.type === 'COMPONENT').map((result) => [result.node.id, result]));
  for (const result of results) {
    const component = componentById.get(result.node.componentId);
    if (component && canReuseComponent(result.node, component.node, tokenOutput.variables, sourceFileKey)) {
      result.reuseName = component.name;
    }
  }
  const pages = liveSource ? new Map(results.map(({ node }) => [node.id, pageForNode(payload, node.id)])) : null;
  const storyGroups = new Map();
  if (liveSource) {
    for (const result of results) {
      const page = pages.get(result.node.id);
      const key = `${page.id}/${result.node.name}`;
      if (!storyGroups.has(key)) storyGroups.set(key, { page, entries: [] });
      storyGroups.get(key).entries.push(result);
    }
  }
  const stories = liveSource ? storyOutputs([...storyGroups.values()]) : [];
  const entries = results.map(({ node, name, reuseName }) => ({
    original_id: node.id,
    ...(node.type === 'INSTANCE' ? {
      component_original_id: node.componentId,
      overridden_fields: [...new Set((node.overrides ?? []).flatMap((override) => override.overriddenFields ?? []))],
      ...(reuseName ? { reused_component_id: node.componentId } : {}),
    } : {}),
    ...(liveSource ? {
      project_name: projectName,
      file_key: figma.fileKey,
      file_name: metadata.name,
      page_id: pages.get(node.id).id,
      page_name: pages.get(node.id).name,
    } : {}),
    ...(sourceFileKey ? { source_url: `https://www.figma.com/design/${sourceFileKey}/?node-id=${node.id.replace(':', '-')}` } : {}),
    type: node.type,
    name: node.name,
    output: `${reuseName ?? name}.tsx`,
  }));
  const directory = liveSource ? resolve(args.out, directoryName(projectName), figma.fileKey) : resolve(args.out);
  await mkdir(directory, { recursive: true });
  let manifest = entries;
  if (liveSource) {
    const previous = await readFile(resolve(directory, 'manifest.json'), 'utf8').then(JSON.parse).catch((error) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    manifest = mergeStoryManifest(previous, entries, stories, !figma.nodeId && !args.name);
    await Promise.all(obsoleteStoryFiles(previous, manifest).map((file) => rm(resolve(directory, file), { force: true })));
  }
  await Promise.all(results.filter((result) => result.reuseName).flatMap(({ name }) => [
    rm(resolve(directory, `${name}.tsx`), { force: true }),
    rm(resolve(directory, `${name}.css`), { force: true }),
  ]));
  await Promise.all(results.filter((result) => !result.reuseName).flatMap(({ name, tsx, css }) => [
    writeFile(resolve(directory, `${name}.tsx`), tsx),
    writeFile(resolve(directory, `${name}.css`), css),
  ]));
  if (liveSource) {
    await Promise.all(stories.map(({ page, entries, file }) => writeFile(
      resolve(directory, file),
      storySource({ entries, page, projectName, fileName: metadata.name, fileKey: figma.fileKey }),
    )));
  }
  await writeFile(resolve(directory, 'tokens.css'), tokenOutput.css);
  await writeFile(resolve(directory, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  for (const { node, name, reuseName } of results) {
    console.log(reuseName
      ? `Reused ${reuseName} for ${node.type} ${node.id}`
      : `Generated ${basename(directory)}/${name}.tsx and .css from ${node.type} ${node.id}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
