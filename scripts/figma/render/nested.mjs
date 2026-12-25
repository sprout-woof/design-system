import { behaviorOf, isOverlay } from '../components/behaviors/index.mjs';
import { hasFixedCss } from '../components/controls/index.mjs';
import { pageDirectory } from '../output/files.mjs';
import { componentEvents } from '../output/stories.mjs';
import { reactName } from '../source/names.mjs';
import { findComponents } from '../source/nodes.mjs';
import { convertNode, isButtonName } from './react.mjs';
import { overrideProps } from './reuse.mjs';
import { styleFor } from './styles.mjs';

const attempt = (read) => {
  try {
    return read();
  } catch {
    return null;
  }
};
const propertyOf = (line) => line.slice(0, line.indexOf(':'));
const any = (node, matches) => (node.children ?? []).some((child) => matches(child) || any(child, matches));

/** Style of an instance inside parent. As a root it has its own look; its place and size come from the parent. */
function placedStyle(node, parent, variables, look) {
  const button = isButtonName.test(node.name);
  const asRoot = styleFor(node, node, true, variables, button);
  const asChild = styleFor(node, parent, false, variables, button);
  // The fixed CSS of a control decides its height.
  const added = asChild.filter((line) => !asRoot.includes(line) && !(hasFixedCss(node.name) && line.startsWith('height:')));
  const replaced = new Set(added.map(propertyOf));
  const child = new Set(asChild.map(propertyOf));
  // A size that follows the parent has no declaration of its own.
  for (const line of asRoot) if (/^(?:width|height): [\d.]+px;$/.test(line) && !child.has(propertyOf(line))) replaced.add(propertyOf(line));
  // Minimum sizes appear in both, and those set in Figma win.
  return [...added, ...look.filter((line) => line.startsWith('min-') || !replaced.has(propertyOf(line)))];
}

/**
 * The components of a Figma file that other components can use instead of copying their layers.
 * With paged each one is imported from the directory of its page.
 */
export function componentLibrary(payload, variables, fileKey, paged = false) {
  const documents = payload.nodes ? Object.values(payload.nodes).map(({ document }) => document) : [payload.document ?? payload];
  const pages = documents.flatMap((document) => document?.type === 'DOCUMENT' ? document.children ?? [] : [document]);
  const directories = new Map();
  const components = new Map();
  const owners = new Map();
  for (const page of pages) {
    const directory = paged ? attempt(() => pageDirectory(page)) : '';
    for (const node of findComponents(page)) {
      directories.set(node.id, directory);
      if (node.type !== 'COMPONENT') continue;
      const name = attempt(() => reactName(node.name));
      components.set(node.id, { node, name, directory });
      const key = `${directory}/${name}`;
      owners.set(key, (owners.get(key) ?? 0) + 1);
    }
  }
  // Only one of several components with the same name gets a file.
  const usable = ({ name, directory }) => name && directory !== null && owners.get(`${directory}/${name}`) === 1;
  const conversions = new Map();
  const convert = (node, name) => {
    if (!conversions.has(node.id)) conversions.set(node.id, attempt(() => convertNode(node, variables, false, fileKey, name, library)));
    return conversions.get(node.id);
  };

  const library = {
    has: (id) => components.has(id),
    node: (id) => components.get(id)?.node,
    /** Import path of a used component from the file of another node. */
    path: (from, { directory, name }) => directory === directories.get(from) || !paged ? `./${name}` : `../${directory}/${name}`,
    /** How a component renders an instance inside parent, or null when its props cannot do that. */
    reference(instance, parent) {
      const component = components.get(instance.componentId);
      if (!component || !usable(component) || isOverlay(component.node.name)) return null;
      // Its layers may depend on state outside the instance.
      if (any(instance, ({ interactions, boundVariables }) => interactions?.length || boundVariables?.visible)) return null;
      const { visible: _bound, ...boundVariables } = instance.boundVariables ?? {};
      // Renaming an instance does not change what it is.
      const node = { ...instance, name: component.node.name, visible: true, interactions: [], boundVariables };
      const original = convert(component.node, component.name);
      const rendered = original && convert(node, component.name);
      const style = rendered && attempt(() => placedStyle(node, parent, variables, rendered.style));
      const props = style && overrideProps({ ...rendered, style }, original);
      if (!props) return null;
      return {
        id: component.node.id,
        name: component.name,
        figmaName: component.node.name,
        directory: component.directory,
        props,
        labels: rendered.labels,
        stringProps: rendered.stringProps,
        button: isButtonName.test(component.node.name),
        behavior: Boolean(behaviorOf(component.node)),
        events: componentEvents(component.node, original.events),
      };
    },
  };
  return library;
}

/** The nodes with every component that their output imports, including those that the imported ones import. */
export function withUsedComponents(results, library, convert) {
  const all = [...results];
  const known = new Set(all.map(({ node }) => node.id));
  for (const result of all) {
    for (const id of result.uses ?? []) {
      if (known.has(id)) continue;
      known.add(id);
      all.push(convert(library.node(id)));
    }
  }
  return all;
}
