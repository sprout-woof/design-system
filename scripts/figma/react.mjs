import { reactName } from '../component-names.mjs';
import { ROOT_NODE_TYPES } from './mappings.mjs';
import { validateLayout } from './layout.mjs';
import { styleFor } from './styles.mjs';
import { convertSemantic } from './semantic.mjs';
import { visibilityInteractions } from './interactions.mjs';

function cssName(name) {
  return `figma-${name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

// Text styles that a label inherits when they are set on its button.
const INHERITED = /^(?:color|font-[a-z]+|line-height|white-space):/;
// Names that a text layer cannot use as a prop, because React, HTML, or the generated code already uses them.
const RESERVED = new Set(['key', 'ref', 'children', 'className', 'style', 'id', 'props', 'visibility', 'setVisibility', 'current', 'event',
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static', 'await', 'implements', 'interface', 'package', 'private', 'protected', 'public', 'undefined', 'arguments', 'eval']);

const texts = (node) => node.type === 'TEXT' ? [node] : (node.children ?? []).flatMap(texts);

/** Map text layers to props. A button's only label is its children; otherwise a layer's own unique name is the prop. */
function textProps(node, button) {
  const layers = texts(node);
  if (button) return layers.length === 1 ? new Map([[layers[0], 'children']]) : new Map();
  const named = layers.map((layer) => {
    // Figma names an unnamed text layer after its content, which would rename the prop with every text edit.
    if (layer.name === layer.characters || !/^[A-Za-z][A-Za-z0-9]*(?:[ _-]+[A-Za-z0-9]+)*$/.test(layer.name)) return [layer, null];
    const name = layer.name.split(/[ _-]+/).map((word, index) => (index ? word[0].toUpperCase() : word[0].toLowerCase()) + word.slice(1)).join('');
    return [layer, RESERVED.has(name) || /^on[A-Z]/.test(name) ? null : name];
  });
  return new Map(named.filter(([, name]) => name && named.filter(([, other]) => other === name).length === 1));
}

function escapeText(value) {
  return `{${JSON.stringify(value ?? '')}}`;
}

/**
 * Convert one node. Besides the files it returns what an instance may change through props:
 * props (Figma texts), style (declarations of the root element), and fixed (everything else).
 */
export function convertNode(node, variables = new Map(), strictLayout = false, fileKey = null, outputName = null) {
  if (!node || !ROOT_NODE_TYPES.includes(node.type)) throw new Error('Select a Figma component or frame');
  if (strictLayout) validateLayout(node, variables);
  const semantic = convertSemantic(node, fileKey);
  const name = outputName ?? reactName(node.name) + (node.type === 'INSTANCE' ? `Instance${node.id.replace(/[^A-Za-z0-9]/g, '')}` : '');
  const { targets, clicks } = visibilityInteractions(node);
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
  const rootButton = isButtonName.test(node.name) || clicks.has(node.id);
  const labels = textProps(node, rootButton);
  const inheritedLabel = rootButton && labels.size === 1 && node.children?.includes([...labels.keys()][0]) ? [...labels.keys()][0] : null;
  const rules = [];
  let serial = 0;

  function render(current, parent, root = false, insideButton = false) {
    const className = root ? base : `${base}-${++serial}`;
    let style = styleFor(current, parent, root, variables).split('\n').map((line) => line.trim());
    // A label's text style goes on the button, so the style prop can change it.
    if (root && inheritedLabel) style.push(...styleFor(inheritedLabel, current, false, variables).split('\n').map((line) => line.trim()).filter((line) => INHERITED.test(line)));
    if (current === inheritedLabel) style = style.filter((line) => !INHERITED.test(line));
    rules.push({ className, style });
    const isButton = root ? rootButton : (current.type === 'INSTANCE' && isButtonName.test(current.name)) || clicks.has(current.id);
    const children = (current.children ?? []).map((child) => render(child, current, false, insideButton || isButton)).join('\n');
    const tag = isButton ? 'button' : insideButton || current.type === 'TEXT' ? 'span' : 'div';
    const actions = clicks.get(current.id);
    const change = actions && `setVisibility((current) => ({ ...current, ${actions.map(({ variableId, value }) => `${JSON.stringify(variableId)}: ${value}`).join(', ')} }))`;
    const click = !actions ? '' : root ? ` onClick={(event) => { ${change}; props.onClick?.(event); }}` : ` onClick={() => ${change}}`;
    const visibleVariable = current.boundVariables?.visible?.id;
    const idAttribute = actions || visibleVariable ? ` data-figma-node-id=${JSON.stringify(current.id)}` : '';
    const type = tag === 'button' ? ' type="button"' : '';
    const attributes = root
      ? `${type} {...props} className={"${className}" + (className ? ' ' + className : '')}${idAttribute}${click}`
      : ` className="${className}"${type}${idAttribute}${click}`;
    const content = current.type !== 'TEXT' ? children : labels.has(current) ? `{${labels.get(current)}}` : escapeText(current.characters);
    const element = `<${tag}${attributes}>${content}</${tag}>`;
    if (!visibleVariable || !targets.has(visibleVariable)) return element;
    const conditional = `visibility[${JSON.stringify(visibleVariable)}] && ${element}`;
    return root ? conditional : `{${conditional}}`;
  }

  const jsx = render(node, node, true);
  const props = Object.fromEntries([...labels].map(([layer, prop]) => [prop, layer.characters ?? '']));
  const element = rootButton ? 'button' : 'div';
  const own = Object.keys(props).filter((prop) => prop !== 'children');
  // Without a label prop the children come from Figma and cannot be replaced.
  const omitted = [...('children' in props ? [] : ['children']), ...own];
  const htmlProps = omitted.length ? `Omit<ComponentProps<'${element}'>, ${omitted.map((prop) => `'${prop}'`).join(' | ')}>` : `ComponentProps<'${element}'>`;
  const types = `export type ${name}Props = ${htmlProps}${own.length ? ` & { ${own.map((prop) => `${prop}?: ReactNode`).join('; ')} }` : ''};\n`;
  const typeImports = ['ComponentProps', ...(own.length ? ['ReactNode'] : [])];
  const imports = targets.size
    ? `import { useState, ${typeImports.map((type) => `type ${type}`).join(', ')} } from 'react';`
    : `import type { ${typeImports.join(', ')} } from 'react';`;
  const parameters = ['className', ...Object.entries(props).map(([prop, value]) => `${prop} = ${JSON.stringify(value)}`), '...props'].join(', ');
  const source = fileKey ? ` Source: https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}.` : '';
  const state = targets.size ? `  const [visibility, setVisibility] = useState<Record<string, boolean>>(${JSON.stringify(Object.fromEntries(targets))});\n` : '';
  const tsx = `${imports}\nimport './${name}.css';\n\n${types}\n/** Generated from Figma node ${node.id}.${source} */\nexport function ${name}({ ${parameters} }: ${name}Props) {\n${state}  return (\n    ${jsx.split('\n').join('\n    ')}\n  );\n}\n`;
  const css = (list) => list.map(({ className, style }) => `.${className} {\n${style.map((line) => `  ${line}`).join('\n')}\n}`).join('\n\n');
  return { name, tsx, css: `@import './tokens.css';\n\n${css(rules)}\n`, props, style: rules[0].style, fixed: `${state}${jsx}\n${css(rules.slice(1))}` };
}
