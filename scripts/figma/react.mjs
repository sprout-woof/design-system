import { reactName } from '../component-names.mjs';
import { ROOT_NODE_TYPES } from './mappings.mjs';
import { validateLayout } from './layout.mjs';
import { styleFor } from './styles.mjs';
import { convertSemantic } from './semantic.mjs';
import { visibilityInteractions } from './interactions.mjs';

function cssName(name) {
  return `figma-${name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

function escapeText(value) {
  return `{${JSON.stringify(value ?? '')}}`;
}

export function convertNode(node, variables = new Map(), strictLayout = false, fileKey = null, outputName = null) {
  if (!node || !ROOT_NODE_TYPES.includes(node.type)) throw new Error('Select a Figma component or frame');
  if (strictLayout) validateLayout(node, variables);
  const semantic = convertSemantic(node, fileKey);
  if (semantic && node.type !== 'INSTANCE') return semantic;
  const name = outputName ?? reactName(node.name) + (node.type === 'INSTANCE' ? `Instance${node.id.replace(/[^A-Za-z0-9]/g, '')}` : '');
  const base = cssName(name);
  const rules = [];
  let serial = 0;
  const { targets, clicks } = visibilityInteractions(node);

  function render(current, parent, root = false, insideButton = false) {
    const className = root ? base : `${base}-${++serial}`;
    rules.push(`.${className} {\n${styleFor(current, parent, root, variables)}\n}`);
    const isButton = ((root || current.type === 'INSTANCE') && /^Button(?:$|\/|[A-Z])/.test(current.name)) || clicks.has(current.id);
    const children = (current.children ?? []).map((child) => render(child, current, false, insideButton || isButton)).join('\n');
    const tag = isButton ? 'button' : insideButton || current.type === 'TEXT' ? 'span' : 'div';
    const actions = clicks.get(current.id);
    const click = actions ? ` onClick={() => setVisibility((current) => ({ ...current, ${actions.map(({ variableId, value }) => `${JSON.stringify(variableId)}: ${value}`).join(', ')} }))}` : '';
    const visibleVariable = current.boundVariables?.visible?.id;
    const idAttribute = actions || visibleVariable ? ` data-figma-node-id=${JSON.stringify(current.id)}` : '';
    const attributes = `className="${className}"${tag === 'button' ? ' type="button"' : ''}${idAttribute}${click}`;
    const content = current.type === 'TEXT' ? escapeText(current.characters) : children;
    const element = `<${tag} ${attributes}>${content}</${tag}>`;
    if (!visibleVariable || !targets.has(visibleVariable)) return element;
    const conditional = `visibility[${JSON.stringify(visibleVariable)}] && ${element}`;
    return root ? conditional : `{${conditional}}`;
  }

  const jsx = render(node, node, true);
  const source = fileKey ? ` Source: https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}.` : '';
  const state = targets.size ? `  const [visibility, setVisibility] = useState<Record<string, boolean>>(${JSON.stringify(Object.fromEntries(targets))});\n` : '';
  const tsx = `${targets.size ? "import { useState } from 'react';\n" : ''}import './${name}.css';\n\n/** Generated from Figma node ${node.id}.${source} */\nexport function ${name}() {\n${state}  return (\n    ${jsx.split('\n').join('\n    ')}\n  );\n}\n`;
  const css = `@import './tokens.css';\n\n${rules.join('\n\n')}\n`;
  return { name, tsx, css };
}
