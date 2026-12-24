import { ROOT_NODE_TYPES } from './mappings.mjs';

export function parseFigmaUrl(url) {
  const parsed = new URL(url);
  if (parsed.hostname !== 'www.figma.com' && parsed.hostname !== 'figma.com') throw new Error('Expected a figma.com URL');
  const match = parsed.pathname.match(/^\/(?:design|file)\/([^/]+)/);
  const nodeId = parsed.searchParams.get('node-id')?.replace('-', ':');
  if (!match) throw new Error('Figma URL needs a file key');
  return { fileKey: match[1], nodeId };
}

/** A layer that is off in Figma and that no Variable can turn on. */
const isHidden = (node) => node.visible === false && !node.boundVariables?.visible;

/** The layers that Figma shows. Hidden ones may hold notes, so they must not reach the public output. */
export function visibleTree(node) {
  return node.children ? { ...node, children: node.children.filter((child) => !isHidden(child)).map(visibleTree) } : node;
}

export function findComponents(node) {
  if (!node || isHidden(node)) return [];
  if (node.type === 'COMPONENT' || node.type === 'INSTANCE') return [node];
  return (node.children ?? []).flatMap(findComponents);
}

function findById(node, id) {
  if (!node) return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findById(child, id);
    if (found) return found;
  }
  return null;
}

export function hasNode(payload, id) {
  return Boolean(findById(payload.document ?? payload, id));
}

export function selectNodes(payload, id, name, staleId = false) {
  const node = payload.nodes
    ? (id ? payload.nodes[id]?.document : Object.values(payload.nodes)[0]?.document)
    : payload.document ?? payload;
  const selected = id && !payload.nodes ? findById(node, id) : null;
  if (id && !payload.nodes && !selected && !staleId) throw new Error(`Figma node ${id} was not found in the input`);
  const candidates = selected && ROOT_NODE_TYPES.includes(selected.type) && !staleId
    ? [selected]
    : selected && !staleId
    ? findComponents(selected)
    : ROOT_NODE_TYPES.includes(node?.type) && !staleId
    ? [node]
    : findComponents(node);
  const matches = name ? candidates.filter((candidate) => candidate.name === name) : candidates;
  if (!matches.length) throw new Error(`No matching component found${name ? ` for name ${name}` : ''}`);
  if (staleId && matches.length > 1 && !name) {
    throw new Error(`Node ${id} no longer exists. Found multiple components; pass --name:\n${matches.map((item) => `  ${item.id}  ${item.name}`).join('\n')}`);
  }
  return matches;
}
