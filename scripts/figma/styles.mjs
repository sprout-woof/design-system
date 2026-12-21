import { reactName } from '../component-names.mjs';
import { COUNTER_AXIS_ALIGNMENT, FILL_COLOR_PROPERTIES, LAYOUT_DIRECTIONS, PRIMARY_AXIS_ALIGNMENT, SPACING_PROPERTIES, TEXT_STYLE_PROPERTIES } from './mappings.mjs';
import { fillColor } from './tokens.mjs';

function px(value) {
  return `${Number(value.toFixed(2))}px`;
}

export function styleFor(node, parent, root = false, variables = new Map()) {
  const lines = [];
  const box = node.absoluteBoundingBox;
  if (!box) throw new Error(`Node ${node.id} has no absoluteBoundingBox`);
  const inFlow = !root && LAYOUT_DIRECTIONS[parent.layoutMode] && node.layoutPositioning !== 'ABSOLUTE';
  if (!inFlow) lines.push(`position: ${root ? 'relative' : 'absolute'};`);
  if (!root && !inFlow) {
    lines.push(`left: ${px(box.x - parent.absoluteBoundingBox.x)};`);
    lines.push(`top: ${px(box.y - parent.absoluteBoundingBox.y)};`);
  }
  if (!inFlow || node.layoutSizingHorizontal === 'FIXED') lines.push(`width: ${px(box.width)};`);
  if (!inFlow || node.layoutSizingVertical === 'FIXED') lines.push(`height: ${px(box.height)};`);
  lines.push('box-sizing: border-box;');
  if (LAYOUT_DIRECTIONS[node.layoutMode]) {
    lines.push('display: flex;');
    lines.push(`flex-direction: ${LAYOUT_DIRECTIONS[node.layoutMode]};`);
    lines.push(`justify-content: ${PRIMARY_AXIS_ALIGNMENT[node.primaryAxisAlignItems] ?? 'flex-start'};`);
    lines.push(`align-items: ${COUNTER_AXIS_ALIGNMENT[node.counterAxisAlignItems] ?? 'flex-start'};`);
    for (const [field, cssField] of Object.entries(SPACING_PROPERTIES)) {
      const id = node.boundVariables?.[field]?.id;
      const value = id && variables.get(id);
      if ((node[field] ?? 0) !== 0 || value) lines.push(`${cssField}: ${value ?? px(node[field])};`);
    }
  }
  if (root && /^Button(?:$|[A-Z])/.test(reactName(node.name))) {
    lines.push('border: 0;');
    if (!LAYOUT_DIRECTIONS[node.layoutMode]) lines.push('padding: 0;');
  }
  const background = fillColor(node, variables);
  if (background) lines.push(`${node.type === 'TEXT' ? FILL_COLOR_PROPERTIES.TEXT : FILL_COLOR_PROPERTIES.OTHER}: ${background};`);
  if (node.cornerRadius) {
    const radii = ['TOP_LEFT', 'TOP_RIGHT', 'BOTTOM_LEFT', 'BOTTOM_RIGHT']
      .map((corner) => node.boundVariables?.rectangleCornerRadii?.[`RECTANGLE_${corner}_CORNER_RADIUS`]?.id);
    const radius = radii.every((id) => id && id === radii[0]) ? variables.get(radii[0]) : null;
    lines.push(`border-radius: ${radius ?? px(node.cornerRadius)};`);
  }
  if (node.type === 'TEXT') {
    const font = node.style ?? {};
    if (font.fontFamily) lines.push(`font-family: ${JSON.stringify(font.fontFamily)}, sans-serif;`);
    for (const [field, cssField] of Object.entries(TEXT_STYLE_PROPERTIES)) {
      if (font[field]) lines.push(`${cssField}: ${field === 'fontWeight' ? font[field] : px(font[field])};`);
    }
    lines.push('white-space: pre-wrap;');
  }
  return lines.map((line) => `  ${line}`).join('\n');
}
