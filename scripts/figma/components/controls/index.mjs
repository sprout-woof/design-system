import checkbox from './checkbox.mjs';
import details from './details.mjs';
import radioGroup from './radio-group.mjs';
import selectDropdown from './select-dropdown.mjs';
import selectNative from './select-native.mjs';
import textInput from './text-input.mjs';
import { one } from './shared.mjs';

/**
 * Controls whose layers have a fixed meaning. To add one, write a file like the others and list it here.
 * convert returns its props with the Figma texts as defaults, its code, and the root style that Figma decides (style)
 * apart from the fixed CSS. texts: the path of layer names to the text of each prop that holds one.
 * docs: what its page in Storybook says, see componentDocs: notes are for designers and code for developers.
 * drawn: the inner layers come from Figma too. Then convert also returns parts, the declarations that each style prop of an
 * inner element can change, and fixed, the rest of what its layers decide.
 */
const controls = new Map([checkbox, details, radioGroup, selectDropdown, selectNative, textInput].map((control) => [control.figmaName, control]));

/** The control with this Figma name, or undefined. */
export const controlFor = (name) => controls.get(name);
export const isControl = (name) => controls.has(name);
/** Whether the CSS of a control ignores its Figma layers. */
export const hasFixedCss = (name) => isControl(name) && !controls.get(name).drawn;

export function convertSemantic(node, fileKey, variables = new Map()) {
  if (!isControl(node.name)) return null;
  const { name, about, props, style, parts = {}, fixed = '', imports, types, code, css } = controls.get(node.name).convert(node, variables);
  const texts = Object.entries(controls.get(node.name).texts).map(([prop, path]) => [path.reduce(one, node).id, prop]);
  const source = fileKey ? ` Source: https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}.` : '';
  return {
    name,
    tsx: `${imports}\nimport './${name}.css';\n\n${types}\n/** ${about} Generated from Figma node ${node.id}.${source} */\n${code}`,
    css: `@import './tokens.css';\n${css(style.join(' '))}`,
    props,
    style,
    parts,
    fixed: `${name}${fixed}`,
    labels: new Map(texts),
    stringProps: new Set(['placeholder']),
  };
}
