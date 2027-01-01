import { COUNTER_AXIS_ALIGNMENT, FILL_COLOR_PROPERTIES, LAYOUT_DIRECTIONS, PRIMARY_AXIS_ALIGNMENT, SHAPE_TYPES, SPACING_PROPERTIES, TEXT_ALIGNMENT, TEXT_CASE, TEXT_DECORATION, TEXT_STYLE_PROPERTIES } from '../source/mappings.mjs';
import { fillColor, paintColor, rgba } from '../source/tokens.mjs';

const px = (value) => `${Number(value.toFixed(2))}px`;
/** What a typography token sets with the CSS font shorthand. */
const FONT_TOKEN_FIELDS = ['fontSize', 'fontWeight', 'lineHeightPx'];
const SIDES = ['top', 'right', 'bottom', 'left'];
const CORNERS = ['TOP_LEFT', 'TOP_RIGHT', 'BOTTOM_RIGHT', 'BOTTOM_LEFT'];

export const visiblePaints = (paints) => (paints ?? []).filter(({ visible, opacity }) => visible !== false && opacity !== 0);

function radius(node, variables) {
  if (node.type === 'ELLIPSE') return '50%';
  const values = node.rectangleCornerRadii ?? Array(4).fill(node.cornerRadius ?? 0);
  if (!values.some(Boolean)) return null;
  const corners = values.map((value, index) =>
    variables.get(node.boundVariables?.rectangleCornerRadii?.[`RECTANGLE_${CORNERS[index]}_CORNER_RADIUS`]?.id) ?? px(value));
  return new Set(corners).size === 1 ? corners[0] : corners.join(' ');
}

/** A stroke that takes layout space is a border. Otherwise it is a shadow, which leaves the size and children alone. */
function stroke(node, variables) {
  const color = paintColor(visiblePaints(node.strokes).findLast(({ type }) => type === 'SOLID'), variables);
  const weights = node.individualStrokeWeights ? SIDES.map((side) => node.individualStrokeWeights[side] ?? 0) : Array(4).fill(node.strokeWeight ?? 0);
  if (!color || !weights.some(Boolean)) return { border: null, shadows: [] };
  if (node.strokesIncludedInLayout && LAYOUT_DIRECTIONS[node.layoutMode]) {
    const width = new Set(weights).size === 1 ? px(weights[0]) : weights.map(px).join(' ');
    return { border: [`border-width: ${width};`, 'border-style: solid;', `border-color: ${color};`], shadows: [] };
  }
  if (node.individualStrokeWeights) {
    const [top, right, bottom, left] = weights;
    return { border: null, shadows: [[0, top], [-right, 0], [0, -bottom], [left, 0]].filter(([x, y]) => x || y).map(([x, y]) => `inset ${px(x)} ${px(y)} 0 0 ${color}`) };
  }
  const width = weights[0];
  if (node.strokeAlign === 'CENTER') return { border: null, shadows: [`inset 0 0 0 ${px(width / 2)} ${color}`, `0 0 0 ${px(width / 2)} ${color}`] };
  return { border: null, shadows: [`${node.strokeAlign === 'OUTSIDE' ? '' : 'inset '}0 0 0 ${px(width)} ${color}`] };
}

function effectShadows(node, variables) {
  return (node.effects ?? []).filter(({ type, visible }) => visible !== false && (type === 'DROP_SHADOW' || (type === 'INNER_SHADOW' && node.type !== 'TEXT')))
    .map(({ type, offset, radius: blur, spread = 0, color, boundVariables }) => [
      type === 'INNER_SHADOW' ? 'inset' : null, px(offset.x), px(offset.y), px(blur), node.type === 'TEXT' ? null : px(spread),
      variables.get(boundVariables?.color?.id) ?? rgba(color),
    ].filter(Boolean).join(' '));
}

/** Figma sizes that follow the parent or the content instead of a number. */
function flowSize(node, parent) {
  const lines = [];
  const row = parent.layoutMode === 'HORIZONTAL';
  const fill = { row: node.layoutSizingHorizontal === 'FILL', column: node.layoutSizingVertical === 'FILL' };
  if (row ? fill.row : fill.column) lines.push('flex: 1 1 0;', `${row ? 'min-width' : 'min-height'}: 0;`);
  if (row ? fill.column : fill.row) lines.push('align-self: stretch;');
  return lines;
}

function overflows(node) {
  const box = node.absoluteBoundingBox;
  return (node.children ?? []).some(({ absoluteBoundingBox: child }) => child
    && (child.x < box.x - 0.5 || child.y < box.y - 0.5 || child.x + child.width > box.x + box.width + 0.5 || child.y + child.height > box.y + box.height + 0.5));
}

function textStyle(node, variables) {
  const font = node.style ?? {};
  const lines = [];
  const token = variables.get(node.styles?.text);
  // The shorthand resets the other font properties, so it goes first.
  if (token) lines.push(`font: ${token};`);
  else if (font.fontFamily) lines.push(`font-family: ${JSON.stringify(font.fontFamily)}, sans-serif;`);
  for (const [field, cssField] of Object.entries(TEXT_STYLE_PROPERTIES)) {
    if (font[field] && !(token && FONT_TOKEN_FIELDS.includes(field))) lines.push(`${cssField}: ${field === 'fontWeight' ? font[field] : px(font[field])};`);
  }
  if (font.italic) lines.push('font-style: italic;');
  if (TEXT_CASE[font.textCase]) lines.push(`text-transform: ${TEXT_CASE[font.textCase]};`);
  if (TEXT_DECORATION[font.textDecoration]) lines.push(`text-decoration: ${TEXT_DECORATION[font.textDecoration]};`);
  if (TEXT_ALIGNMENT[font.textAlignHorizontal]) lines.push(`text-align: ${TEXT_ALIGNMENT[font.textAlignHorizontal]};`);
  lines.push('white-space: pre-wrap;');
  return lines;
}

/** CSS declarations of one layer. button resets what browsers add to a <button>. */
export function styleFor(node, parent, root = false, variables = new Map(), button = false) {
  const lines = [];
  const box = node.absoluteBoundingBox;
  if (!box) throw new Error(`Node ${node.id} has no absoluteBoundingBox`);
  const inFlow = !root && LAYOUT_DIRECTIONS[parent.layoutMode] && node.layoutPositioning !== 'ABSOLUTE';
  const hug = { width: node.layoutSizingHorizontal === 'HUG', height: node.layoutSizingVertical === 'HUG' };
  if (!inFlow) lines.push(`position: ${root ? 'relative' : 'absolute'};`);
  if (!root && !inFlow) {
    lines.push(`left: ${px(box.x - parent.absoluteBoundingBox.x)};`);
    lines.push(`top: ${px(box.y - parent.absoluteBoundingBox.y)};`);
  }
  if (inFlow) lines.push(...flowSize(node, parent));
  if (root && hug.width) lines.push('width: fit-content;');
  else if (!inFlow || node.layoutSizingHorizontal === 'FIXED') lines.push(`width: ${px(box.width)};`);
  if ((!inFlow && !(root && hug.height)) || node.layoutSizingVertical === 'FIXED') lines.push(`height: ${px(box.height)};`);
  for (const [field, cssField] of [['minWidth', 'min-width'], ['maxWidth', 'max-width'], ['minHeight', 'min-height'], ['maxHeight', 'max-height']]) {
    if (node[field]) lines.push(`${cssField}: ${px(node[field])};`);
  }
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
    if (node.layoutWrap === 'WRAP') lines.push('flex-wrap: wrap;', `row-gap: ${px(node.counterAxisSpacing ?? 0)};`);
  }
  const { border, shadows } = stroke(node, variables);
  if (button) {
    if (!border) lines.push('border: 0;');
    if (!LAYOUT_DIRECTIONS[node.layoutMode]) lines.push('padding: 0;');
    lines.push('cursor: pointer;');
  }
  // A vector's fill colors its shape, not its box.
  const background = SHAPE_TYPES.includes(node.type) ? null : fillColor(node, variables);
  if (background) lines.push(`${node.type === 'TEXT' ? FILL_COLOR_PROPERTIES.TEXT : FILL_COLOR_PROPERTIES.OTHER}: ${background};`);
  if (button && (!background || node.type === 'TEXT')) lines.push('background-color: transparent;');
  const corners = radius(node, variables);
  if (corners) lines.push(`border-radius: ${corners};`);
  if (border) lines.push(...border);
  const effects = effectShadows(node, variables);
  if (node.type === 'TEXT') {
    if (effects.length) lines.push(`text-shadow: ${effects.join(', ')};`);
  } else if (!SHAPE_TYPES.includes(node.type) && (shadows.length || effects.length)) {
    lines.push(`box-shadow: ${[...shadows, ...effects].join(', ')};`);
  }
  if ((node.opacity ?? 1) !== 1) lines.push(`opacity: ${Number(node.opacity.toFixed(3))};`);
  if (node.clipsContent && overflows(node)) lines.push('overflow: hidden;');
  if (node.type === 'TEXT') lines.push(...textStyle(node, variables));
  return lines;
}

const declarations = (style) => new Map(style.map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1, -1).trim()]));

// Values that undo a declaration that the other style no longer has, such as rounded corners set to 0.
const RESET = { width: 'auto', 'border-radius': '0', gap: '0', 'padding-top': '0', 'padding-right': '0', 'padding-bottom': '0', 'padding-left': '0', 'background-color': 'transparent', 'box-shadow': 'none', opacity: '1', height: 'auto', overflow: 'visible' };

/** Declarations that turn the style before into after, as a Map, or null when one cannot be undone. */
export function styleChanges(after, before) {
  const from = declarations(before);
  const to = declarations(after);
  for (const property of from.keys()) {
    if (to.has(property)) continue;
    if (!RESET[property]) return null;
    to.set(property, RESET[property]);
  }
  return new Map([...to].filter(([property, value]) => from.get(property) !== value));
}
