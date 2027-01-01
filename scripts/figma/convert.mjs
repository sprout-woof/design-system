#!/usr/bin/env node
import { readFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { figmaToken } from './source/api.mjs';
import { readFigmaFile } from './source/file.mjs';
import { layoutIssues } from './checks/layout.mjs';
import { hasNode, parseFigmaUrl, selectNodes } from './source/nodes.mjs';
import { componentLibrary, withUsedComponents } from './render/nested.mjs';
import { convertNode } from './render/react.mjs';
import { collectStates, withStates } from './source/states.mjs';
import { linkStyles, tokenVariables } from './source/tokens.mjs';
import { tokenIssues } from './checks/tokens.mjs';
import { assertUniqueNames, manifestEntry, writePages } from './output/files.mjs';
import { findTokens, projectPrefix } from './source/projects.mjs';
import { unsupported } from './checks/support.mjs';
import { ownsFiles, resolveInstances } from './render/reuse.mjs';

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
  // Read the whole file even for one node, because an instance may come from a component on another page.
  const { payload, metadata } = await readFigmaFile(figma.fileKey, figmaToken());
  const staleId = Boolean(figma.nodeId && !hasNode(payload, figma.nodeId));
  return { payload, staleId, metadata };
}

/**
 * Convert nodes of one Figma payload and write them under out.
 * With metadata the output goes to <project>/<file key>/<page>/; without it, directly to out.
 * With skipFailures a file may have no components, and a component that cannot be converted is reported in failures instead of stopping the others.
 */
export async function convertPayload({ payload: source, staleId = false, metadata = null, figma = null, name, out, strictLayout, strictDesign, strictNames = [], tokens, skipFailures = false }) {
  const sourceFileKey = figma?.fileKey ?? null;
  const projectName = metadata?.folder_name;
  if (metadata && !projectName) throw new Error('Figma file has no project; move it into a Figma project');
  const tokenOutput = tokenVariables(tokens, { fileKey: sourceFileKey, ...(projectName ? { prefix: projectPrefix(projectName) } : {}) });
  const payload = source.document ? { ...source, document: collectStates(linkStyles(source.document, tokenOutput.variables)) }
    : source.nodes ? { ...source, nodes: Object.fromEntries(Object.entries(source.nodes).map(([id, item]) => [id, { ...item, document: collectStates(item.document) }])) }
    : collectStates(source);
  const nodes = selectNodes(payload, figma?.nodeId, name, staleId, skipFailures);
  const missing = strictNames.filter((strictName) => !nodes.some((node) => node.name === strictName));
  if (missing.length) throw new Error(`Strict components were not found in Figma: ${missing.join(', ')}`);
  if (strictLayout || strictDesign || strictNames.length) {
    const issues = nodes.flatMap((node) => {
      const design = strictDesign || strictNames.includes(node.name);
      return [
        ...(strictLayout || design ? layoutIssues(node, tokenOutput.variables) : []),
        ...(design ? tokenIssues(node, tokenOutput.variables) : []),
      ];
    });
    if (issues.length) throw new Error(`Design validation failed (${issues.length} issue${issues.length === 1 ? '' : 's'}):\n${issues.map((issue) => `- ${issue}`).join('\n')}`);
  }
  const library = componentLibrary(payload, tokenOutput.variables, sourceFileKey, Boolean(metadata));
  const convert = (node) => ({ node, ...convertNode(node, tokenOutput.variables, false, sourceFileKey, null, library) });
  let results = [];
  const failures = [];
  let changes = [];
  for (const node of nodes) {
    try {
      results.push(convert(node));
    } catch (error) {
      if (!skipFailures) throw error;
      failures.push({ node, message: error.message });
    }
  }
  // A component that is converted alone still imports the ones it uses.
  results = withUsedComponents(results, library, convert);
  let directory = resolve(out);
  if (metadata) {
    const isPage = payload.document?.children?.some((page) => page.id === figma.nodeId);
    changes = await writePages({
      failures: skipFailures ? failures : null,
      out: directory,
      payload,
      results,
      variables: tokenOutput.variables,
      tokensCss: tokenOutput.css,
      fileKey: figma.fileKey,
      fileName: metadata.name,
      projectName,
      library,
      completePages: name ? new Set() : !figma.nodeId ? 'all' : new Set(isPage ? [figma.nodeId] : []),
    });
  } else {
    resolveInstances(results, payload, tokenOutput.variables, sourceFileKey, library);
    assertUniqueNames(results.filter(ownsFiles));
    await mkdir(directory, { recursive: true });
    await Promise.all(results.flatMap((result) => [[`${result.name}.tsx`, result.tsx], [`${result.name}.css`, result.css]]
      .map(([file, content]) => !ownsFiles(result) ? rm(resolve(directory, file), { force: true }) : writeFile(resolve(directory, file), content))));
    await writeFile(resolve(directory, 'tokens.css'), tokenOutput.css);
    await writeFile(resolve(directory, 'manifest.json'), JSON.stringify(results.filter(ownsFiles).map((result) => manifestEntry(result, sourceFileKey)), null, 2) + '\n');
  }
  const failed = new Set(failures.map(({ node }) => node.id));
  const converted = results.filter(({ node }) => !failed.has(node.id) && !failed.has(node.componentId));
  for (const { node, name, duplicateOf, usesComponent, componentConverted, directory: page } of converted) {
    console.log(duplicateOf
      ? `Skipped ${node.name} ${node.id}: same as ${duplicateOf}`
      : usesComponent ? `${componentConverted ? 'Shown as props of' : 'Not updated; convert the full file or its component'} ${usesComponent}: ${node.name} ${node.id}`
      : `Generated ${page ?? basename(directory)}/${name}.tsx and .css from ${node.type} ${node.id}`);
  }
  const warnings = converted.filter(ownsFiles).flatMap(({ node, linked, notes = [] }) => [...new Map(withStates(node).flatMap((item) => unsupported(item, linked)).map((warning) => [JSON.stringify(warning), warning])).values(), ...notes].map((warning) => ({ component: `${node.name} (${node.id})`, ...warning })));
  for (const { component, node, message } of warnings) console.log(`Check ${component}: ${node === component ? '' : `${node}: `}${message}`);
  return {
    nodes: converted.filter(({ duplicateOf }) => !duplicateOf).map(({ node }) => node),
    // An instance fails for the same reason as its component.
    failures: failures.filter(({ node }) => !failed.has(node.componentId)),
    warnings,
    changes,
  };
}

async function main() {
  const args = options(process.argv.slice(2));
  const figma = args.url ? parseFigmaUrl(args.url) : null;
  const liveSource = Boolean(figma && !args.input);
  const { payload, staleId, metadata } = await loadPayload(args, figma);
  if (liveSource && !metadata?.name) throw new Error('Figma file metadata has no file name');
  let tokens = {};
  if (args.tokens) tokens = JSON.parse(await readFile(resolve(args.tokens), 'utf8'));
  else if (metadata?.folder_name) {
    const { source } = await findTokens(resolve(import.meta.dirname, '../..'), metadata.folder_name, [figma.fileKey]);
    if (source) tokens = JSON.parse(source);
  }
  await convertPayload({
    payload,
    staleId,
    metadata: liveSource ? metadata : null,
    figma,
    name: args.name,
    out: args.out,
    strictLayout: args['strict-layout'],
    strictDesign: args['strict-design'],
    tokens,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
