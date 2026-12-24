import { reactName } from '../component-names.mjs';
import { ROOT_NODE_TYPES } from './mappings.mjs';
import { validateLayout } from './layout.mjs';
import { styleFor } from './styles.mjs';
import { convertSemantic } from './semantic.mjs';
import { visibilityInteractions } from './interactions.mjs';
import { behaviorCode, behaviorOf, iconPaint } from './behaviors.mjs';
import { visibleTree } from './nodes.mjs';
import { paintColor } from './tokens.mjs';

function cssName(name) {
  return `figma-${name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

// Text styles that a label inherits when they are set on its button.
const INHERITED = /^(?:color|font-[a-z]+|line-height|letter-spacing|text-transform|white-space):/;
// Names that a text layer cannot use as a prop, because React, HTML, or the generated code already uses them.
const RESERVED = new Set(['key', 'ref', 'open', 'close', 'duration', 'placement', 'paused', 'latest', 'root', 'titleId', 'pressOutside', 'closeLabel', 'children', 'className', 'style', 'id', 'props', 'visibility', 'setVisibility', 'current', 'event',
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static', 'await', 'implements', 'interface', 'package', 'private', 'protected', 'public', 'undefined', 'arguments', 'eval']);

const texts = (node) => node.type === 'TEXT' ? [node] : (node.children ?? []).flatMap(texts);

/** Map text layers to props. A button's only label is its children; otherwise a layer's own unique name is the prop. */
function textProps(node, button, fixed = new Map()) {
  const layers = texts(node).filter(({ id }) => !fixed.has(id));
  if (button) return layers.length === 1 ? new Map([[layers[0], 'children']]) : new Map();
  const named = layers.map((layer) => {
    // Figma names an unnamed text layer after its content, which would rename the prop with every text edit.
    if (layer.name === layer.characters || !/^[A-Za-z][A-Za-z0-9]*(?:[ _-]+[A-Za-z0-9]+)*$/.test(layer.name)) return [layer, null];
    const name = layer.name.split(/[ _-]+/).map((word, index) => (index ? word[0].toUpperCase() : word[0].toLowerCase()) + word.slice(1)).join('');
    return [layer, RESERVED.has(name) || /^on[A-Z]/.test(name) ? null : name];
  });
  const taken = new Set(fixed.values());
  return new Map([
    ...texts(node).filter(({ id }) => fixed.has(id)).map((layer) => [layer, fixed.get(layer.id)]),
    ...named.filter(([, name]) => name && !taken.has(name) && named.filter(([, other]) => other === name).length === 1),
  ]);
}

function escapeText(value) {
  return `{${JSON.stringify(value ?? '')}}`;
}

/**
 * Convert one node. Besides the files it returns what an instance may change through props:
 * props (Figma texts), style (declarations of the root element), and fixed (everything else).
 */
export function convertNode(figmaNode, variables = new Map(), strictLayout = false, fileKey = null, outputName = null) {
  if (!figmaNode || !ROOT_NODE_TYPES.includes(figmaNode.type)) throw new Error('Select a Figma component or frame');
  if (strictLayout) validateLayout(figmaNode, variables);
  const semantic = convertSemantic(figmaNode, fileKey);
  // Select/Native keeps its options in a hidden layer; every other component shows only what Figma shows.
  const node = semantic ? figmaNode : visibleTree(figmaNode);
  const name = outputName ?? reactName(node.name) + (node.type === 'INSTANCE' ? `Instance${node.id.replace(/[^A-Za-z0-9]/g, '')}` : '');
  const behavior = semantic ? null : behaviorOf(node);
  // A name that sets the behavior replaces prototype interactions.
  const { targets, clicks } = behavior ? { targets: new Map(), clicks: new Map() } : visibilityInteractions(node);
  if (semantic) {
    if (targets.size || clicks.size) {
      throw new Error(`${node.name} (${node.id}): prototype actions and variable-bound visibility are not supported by semantic conversion`);
    }
    if (name === semantic.name) return semantic;
    let tsx = semantic.tsx.replaceAll(new RegExp(`\\b${semantic.name}(?=Props\\b|\\.css|\\()`, 'g'), name);
    let css = semantic.css;
    if (node.type === 'INSTANCE' && !outputName) {
      const className = css.match(/\.([a-z0-9-]+)\s*\{/)?.[1];
      if (!className) throw new Error(`${node.name} (${node.id}): semantic CSS class is missing`);
      const scoped = `${className}-instance${node.id.replace(/[^A-Za-z0-9]/g, '')}`;
      tsx = tsx.replace(/className=(\{?)"([^"]+)"/g, (match, brace, value) => value.startsWith(className) ? `className=${brace}"${value.replace(className, scoped)}"` : match);
      css = css.replaceAll(`.${className}`, `.${scoped}`);
    }
    return { ...semantic, name, tsx, css };
  }
  const base = cssName(name);
  const isButtonName = /^Button(?:$|\/|[A-Z])/;
  const code = behavior && behaviorCode(behavior, base);
  const rootButton = isButtonName.test(node.name) || clicks.has(node.id);
  const labels = textProps(node, rootButton, behavior?.texts);
  const inheritedLabel = rootButton && labels.size === 1 && node.children?.includes([...labels.keys()][0]) ? [...labels.keys()][0] : null;
  const rules = [];
  let serial = 0;

  function render(current, parent, root = false, insideButton = false) {
    const className = root ? base : `${base}-${++serial}`;
    const role = behavior?.buttons.get(current.id);
    const isButton = root ? rootButton : !insideButton && ((current.type === 'INSTANCE' && isButtonName.test(current.name)) || clicks.has(current.id) || Boolean(role));
    let style = styleFor(current, parent, root, variables, isButton);
    // A label's text style goes on the button, so the style prop can change it.
    if (root && inheritedLabel) style.push(...styleFor(inheritedLabel, current, false, variables).filter((line) => INHERITED.test(line)));
    if (current === inheritedLabel) style = style.filter((line) => !INHERITED.test(line));
    if (root && code?.position) style = [...code.position, ...style.filter((line) => line !== 'position: relative;').map((line) => line === 'width: fit-content;' ? 'width: max-content;' : line)];
    // First, so the declarations from Figma win.
    if (root && code?.reset) style = ['border: 0;', 'padding: 0;', ...(style.some((line) => line.startsWith('background-color:')) ? [] : ['background-color: transparent;']), ...style];
    rules.push({ className, style });
    if (role?.icon) {
      const box = current.absoluteBoundingBox;
      const color = paintColor(iconPaint(current), variables);
      style.push('display: flex;', 'align-items: center;', 'justify-content: center;', `font: ${Math.round(Math.min(box.width, box.height))}px/1 sans-serif;`, ...(color ? [`color: ${color};`] : []));
      return `<button className="${className}" type="button" aria-label={closeLabel} onClick={${code.close}}><span aria-hidden="true">×</span></button>`;
    }
    const children = (current.children ?? []).map((child) => render(child, current, false, insideButton || isButton)).join('\n');
    const tag = isButton ? 'button' : root && code ? code.element : insideButton || current.type === 'TEXT' || code?.element === 'span' ? 'span' : 'div';
    const actions = clicks.get(current.id);
    const change = actions && `setVisibility((current) => ({ ...current, ${actions.map(({ variableId, value }) => `${JSON.stringify(variableId)}: ${value}`).join(', ')} }))`;
    const click = role ? ` onClick={${behavior.closes.includes(role.role) ? code.close : `() => on${role.role}?.()`}}`
      : !actions ? '' : root ? ` onClick={(event) => { ${change}; props.onClick?.(event); }}` : ` onClick={() => ${change}}`;
    const visibleVariable = current.boundVariables?.visible?.id;
    const bound = visibleVariable && targets.has(visibleVariable);
    const idAttribute = actions || bound ? ` data-figma-node-id=${JSON.stringify(current.id)}` : '';
    const type = tag === 'button' ? ' type="button"' : '';
    const titleId = behavior?.kind === 'Dialog' && behavior.texts.get(current.id) === 'title' ? ' id={titleId}' : '';
    const attributes = root
      ? `${type}${code?.attributes ?? ' {...props}'} className={"${className}" + (className ? ' ' + className : '')}${idAttribute}${click}${code?.handlers ?? ''}`
      : ` className="${className}"${type}${titleId}${idAttribute}${click}`;
    const content = current.type !== 'TEXT' ? children : labels.has(current) ? `{${labels.get(current)}}` : escapeText(current.characters);
    const element = `<${tag}${attributes}>${content}</${tag}>`;
    if (!bound) return element;
    const conditional = `visibility[${JSON.stringify(visibleVariable)}] && ${element}`;
    return root ? conditional : `{${conditional}}`;
  }

  const drawn = render(node, node, true);
  const jsx = code?.wrap ? code.wrap(drawn) : drawn;
  const props = Object.fromEntries([...labels].map(([layer, prop]) => [prop, layer.characters ?? '']));
  if ([...behavior?.buttons.values() ?? []].some(({ icon }) => icon)) props.closeLabel = '닫기';
  const element = rootButton ? 'button' : code?.element ?? 'div';
  const own = Object.keys(props).filter((prop) => prop !== 'children');
  // Without a label prop the children come from Figma and cannot be replaced.
  const behaviorProps = (code?.types ?? []).map((type) => type.slice(0, type.search(/\??:/)));
  const omitted = [...('children' in props ? [] : ['children']), ...own, ...behaviorProps.filter((prop) => prop !== 'children'), ...(code?.element === 'dialog' ? ['ref'] : []), ...(code?.element === 'span' ? ['id'] : [])];
  const htmlProps = omitted.length ? `Omit<ComponentProps<'${element}'>, ${omitted.map((prop) => `'${prop}'`).join(' | ')}>` : `ComponentProps<'${element}'>`;
  const members = [...own.map((prop) => `${prop}?: ${prop === 'closeLabel' ? 'string' : 'ReactNode'}`), ...(code?.types ?? [])];
  const types = `export type ${name}Props = ${htmlProps}${members.length ? ` & { ${members.join('; ')} }` : ''};\n`;
  const typeImports = ['ComponentProps', ...(own.some((prop) => prop !== 'closeLabel') ? ['ReactNode'] : []), ...(code?.typeImports ?? [])];
  const values = code?.values ?? (targets.size ? ['useState'] : []);
  const imports = values.length
    ? `import { ${values.join(', ')}, ${typeImports.map((type) => `type ${type}`).join(', ')} } from 'react';`
    : `import type { ${typeImports.join(', ')} } from 'react';`;
  const parameters = ['className', ...Object.entries(props).map(([prop, value]) => `${prop} = ${JSON.stringify(value)}`), ...(code?.parameters ?? []), '...props'].join(', ');
  const source = fileKey ? ` Source: https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}.` : '';
  const state = code?.state ?? (targets.size ? `  const [visibility, setVisibility] = useState<Record<string, boolean>>(${JSON.stringify(Object.fromEntries(targets))});\n` : '');
  const tsx = `${imports}\nimport './${name}.css';\n\n${types}\n/** ${code ? `${code.about} ` : ''}Generated from Figma node ${node.id}.${source} */\nexport function ${name}({ ${parameters} }: ${name}Props) {\n${state}  return (\n    ${jsx.split('\n').join('\n    ')}\n  );\n}\n`;
  const css = (list) => list.map(({ className, style }) => `.${className} {\n${style.map((line) => `  ${line}`).join('\n')}\n}`).join('\n\n');
  const extra = code?.css ? `\n\n${code.css}` : '';
  return { name, tsx, css: `@import './tokens.css';\n\n${css(rules)}${extra}\n`, props, style: rules[0].style, fixed: `${state}${jsx}\n${css(rules.slice(1))}` };
}
