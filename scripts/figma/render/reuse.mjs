import { reactName } from '../source/names.mjs';
import { findComponents } from '../source/nodes.mjs';
import { convertNode } from './react.mjs';

/** What a node renders, without what differs for every node such as its ID. */
function render(node, variables, fileKey, library) {
  const { props, style, parts, fixed } = convertNode(node, variables, false, fileKey, reactName(node.name), library);
  const prefix = node.type === 'INSTANCE' ? `I${node.id};` : 'I';
  return { props, style, parts, fixed: fixed.replaceAll(`data-figma-node-id="${prefix}`, 'data-figma-node-id="') };
}

const keyOf = (node, { props, style, parts, fixed }) =>
  JSON.stringify([node.type === 'INSTANCE' ? node.componentId : node.id, node.name, props, style, parts, fixed]);

/** Equal keys mean the same component rendered the same way. */
export function renderKey(node, variables, fileKey) {
  return keyOf(node, render(node, variables, fileKey));
}

const declarations = (style) => new Map(style.map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1, -1).trim()]));
const camelCase = (property) => property.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

// Values that undo a declaration of the component that the instance no longer has, such as rounded corners set to 0.
const RESET = { width: 'auto', 'border-radius': '0', gap: '0', 'padding-top': '0', 'padding-right': '0', 'padding-bottom': '0', 'padding-left': '0', 'background-color': 'transparent', 'box-shadow': 'none', opacity: '1', height: 'auto', overflow: 'visible' };

/** Declarations that turn the style of the component into that of the instance, or null when one cannot be undone. */
function changedStyle(instance, component) {
  const from = declarations(component);
  const to = declarations(instance);
  for (const property of from.keys()) {
    if (to.has(property)) continue;
    if (!RESET[property]) return null;
    to.set(property, RESET[property]);
  }
  return Object.fromEntries([...to].filter(([property, value]) => from.get(property) !== value).map(([property, value]) => [camelCase(property), value]));
}

/** Props that make the component render like the instance, or null when a nested layer differs. */
export function overrideProps(instance, component) {
  if (instance.fixed !== component.fixed) return null;
  const styles = { style: changedStyle(instance.style, component.style) };
  for (const [prop, own] of Object.entries(component.parts ?? {})) styles[prop] = changedStyle(instance.parts[prop], own);
  if (Object.values(styles).includes(null)) return null;
  const props = Object.fromEntries(Object.entries(instance.props).filter(([name, value]) => JSON.stringify(value) !== JSON.stringify(component.props[name])));
  return { ...props, ...Object.fromEntries(Object.entries(styles).filter(([, style]) => Object.keys(style).length)) };
}

/**
 * Decide how each instance is shown, looking at the whole file:
 * - duplicateOf: renders like its component or an earlier instance, so it needs no output
 * - usesComponent: its component renders it with other props; the component's result lists it in instances
 * - neither: a nested layer differs, or its component is in another file, so it becomes its own component
 * One Map lookup per node keeps this linear in the number of nodes.
 */
export function resolveInstances(results, payload, variables, fileKey, library = null) {
  const selected = new Map(results.map((result) => [result.node, result]));
  const sources = new Set(results.map(({ node }) => node.type === 'INSTANCE' ? node.componentId : node.id));
  const nodes = [...new Set([...findComponents(payload.document), ...selected.keys()])]
    .filter((node) => sources.has(node.type === 'INSTANCE' ? node.componentId : node.id));
  const first = new Map();
  const components = new Map();
  for (const result of results) Object.assign(result, { duplicateOf: null, usesComponent: null, instances: [] });
  // Components first, so an instance placed before its component still counts as the duplicate.
  for (const node of [...nodes.filter(({ type }) => type !== 'INSTANCE'), ...nodes.filter(({ type }) => type === 'INSTANCE')]) {
    const result = selected.get(node);
    let rendered;
    try {
      rendered = render(node, variables, fileKey, library);
    } catch (error) {
      if (result) throw error;
      continue; // An unsupported node outside this conversion must not block it.
    }
    const key = keyOf(node, rendered);
    const same = first.get(key);
    if (!same) first.set(key, node.id);
    if (node.type !== 'INSTANCE') {
      components.set(node.id, { node, rendered, result });
      continue;
    }
    if (same) {
      if (result) result.duplicateOf = same;
      continue;
    }
    const component = components.get(node.componentId);
    const props = component?.node.name === node.name ? overrideProps(rendered, component.rendered) : null;
    if (!props) continue;
    if (result) Object.assign(result, { usesComponent: node.componentId, componentConverted: Boolean(component.result) });
    component.result?.instances.push({ node, props });
  }
}

/** Results that get their own files. */
export const ownsFiles = ({ duplicateOf, usesComponent }) => !duplicateOf && !usesComponent;
