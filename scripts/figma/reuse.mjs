import { reactName } from '../component-names.mjs';
import { findComponents } from './nodes.mjs';
import { convertNode } from './react.mjs';

/** Equal keys mean the same component rendered the same way. Drops what differs for every node: the source comment and the instance prefix on layer IDs. */
export function renderKey(node, variables, fileKey) {
  const { css, tsx } = convertNode(node, variables, false, fileKey, reactName(node.name));
  const prefix = node.type === 'INSTANCE' ? `I${node.id};` : 'I';
  const code = tsx.replace(/^\/\*\*.*\*\/\n/m, '')
    .replaceAll(`data-figma-node-id="${prefix}`, 'data-figma-node-id="');
  return JSON.stringify([node.type === 'INSTANCE' ? node.componentId : node.id, node.name, css, code]);
}

/**
 * Set duplicateOf on instances that render like their component or an earlier instance anywhere in the file.
 * One Map lookup per node keeps this linear in the number of nodes.
 */
export function markDuplicates(results, payload, variables, fileKey) {
  const selected = new Set(results.map(({ node }) => node));
  const sources = new Set(results.map(({ node }) => node.componentId).filter(Boolean));
  const nodes = [...new Set([...findComponents(payload.document), ...selected])]
    .filter((node) => sources.has(node.type === 'INSTANCE' ? node.componentId : node.id));
  const first = new Map();
  const duplicates = new Map();
  // Components first, so an instance placed before its component still counts as the duplicate.
  for (const node of [...nodes.filter(({ type }) => type === 'COMPONENT'), ...nodes.filter(({ type }) => type === 'INSTANCE')]) {
    let key;
    try {
      key = renderKey(node, variables, fileKey);
    } catch (error) {
      if (selected.has(node)) throw error;
      continue; // An unsupported node outside this conversion must not block it.
    }
    if (!first.has(key)) first.set(key, node.id);
    else if (node.type === 'INSTANCE') duplicates.set(node, first.get(key));
  }
  for (const result of results) result.duplicateOf = duplicates.get(result.node) ?? null;
}
