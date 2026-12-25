import { isDeepStrictEqual } from 'node:util';
import { SPACING_PROPERTIES } from './mappings.mjs';

export function rgba({ r, g, b, a = 1 } = {}, opacity = 1) {
  if ([r, g, b].some((part) => typeof part !== 'number')) return null;
  const hex = [r, g, b].map((part) => Math.round(part * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  const alpha = opacity * a;
  return alpha === 1 ? `#${hex}` : `rgba(${[r, g, b].map((part) => Math.round(part * 255)).join(', ')}, ${Number(alpha.toFixed(3))})`;
}

const px = (value) => `${Number(value.toFixed(2))}px`;

function solidColor(paint) {
  return !paint || paint.type !== 'SOLID' || paint.visible === false ? null : rgba(paint.color, paint.opacity ?? 1);
}

/** The CSS color of a solid paint: its token when registered, otherwise the fixed value. */
export function paintColor(paint, variables) {
  const token = variables.get(paint?.boundVariables?.color?.id);
  if (!token) return solidColor(paint);
  const opacity = paint.opacity ?? 1;
  return opacity === 1 ? token : `color-mix(in srgb, ${token} ${Number((opacity * 100).toFixed(1))}%, transparent)`;
}

/** The only paint of a color style. Gradients, images, and stacked paints are not one color. */
const stylePaint = (paints) => paints?.length === 1 && solidColor(paints[0]) ? paints[0] : null;

const PAINT_STYLES = [['fills', 'fill'], ['strokes', 'stroke']];
/** Figma writes the style of a paint list as "fill" or as "fills", depending on the node. */
const paintStyle = (node, list, name) => node.styles?.[name] ?? node.styles?.[list];

/** A copy of a layer tree in which a paint with a registered color style points to its token, as a bound Variable does. */
export function linkStyles(node, variables) {
  const next = { ...node };
  for (const [list, name] of PAINT_STYLES) {
    const id = paintStyle(node, list, name);
    const paint = stylePaint(node[list]);
    // The opacity of the paint is part of the style, so the token has it already.
    if (paint && variables.has(id) && !variables.has(paint.boundVariables?.color?.id)) {
      next[list] = [{ ...paint, opacity: 1, boundVariables: { ...paint.boundVariables, color: { id } } }];
    }
  }
  if (node.children) next.children = node.children.map((child) => linkStyles(child, variables));
  return next;
}

/** Figma draws the last paint on top. */
export function fillColor(node, variables) {
  return paintColor(node.fills?.findLast((item) => item.type === 'SOLID' && item.visible !== false), variables);
}

/** A text style becomes a CSS font shorthand. Letter spacing is not part of it. */
const cssValue = ({ $type, $value }) => $type === 'typography'
  ? `${$value.fontWeight} ${$value.fontSize}/${$value.lineHeight} ${JSON.stringify($value.fontFamily)}, sans-serif`
  : $value;

/**
 * CSS declarations of a project's tokens, and the CSS variable for each Figma Variable and style of one file.
 * Their IDs are only unique inside a file, so tokens of the project's other files are not matched.
 */
export function tokenVariables(tokens, { prefix = 'sprout', fileKey = null } = {}) {
  const variables = new Map();
  const declarations = [];
  function walk(value, path = []) {
    for (const [key, entry] of Object.entries(value)) {
      if (key.startsWith('$')) continue;
      const next = [...path, key];
      if (entry.$type && entry.$value) {
        const cssName = `--${prefix}__${next.join('-')}`;
        declarations.push(`  ${cssName}: ${cssValue(entry)};`);
        const figma = entry.$extensions?.figma;
        const id = figma?.variableId ?? figma?.styleId;
        if (id && (!fileKey || figma.fileKey === fileKey)) variables.set(id, `var(${cssName})`);
      } else if (entry && typeof entry === 'object') walk(entry, next);
    }
  }
  walk(tokens);
  return { variables, css: `:root {\n${declarations.join('\n')}\n}\n` };
}

/** List tokens that name a Figma Variable or style. */
export function linkedTokens(tokens, path = []) {
  return Object.entries(tokens).flatMap(([key, entry]) => {
    if (key.startsWith('$') || !entry || typeof entry !== 'object') return [];
    if (!entry.$type) return linkedTokens(entry, [...path, key]);
    const { variableId, styleId, fileKey } = entry.$extensions?.figma ?? {};
    const id = variableId ?? styleId;
    if (!id) return [];
    const name = [...path, key].join('.');
    if (!fileKey) throw new Error(`Token ${name} (${id}) needs figma.fileKey, because Variable and style IDs are only unique inside one file`);
    return [{ name, id, fileKey, type: entry.$type, value: entry.$value }];
  });
}

/** Styles of a library belong to another file, and only their owner should name them. */
const isLocalStyle = (styles, id) => Boolean(id && styles[id] && !styles[id].remote);

const typography = ({ fontFamily, fontSize, fontWeight, lineHeightPx, letterSpacing = 0 }) =>
  ({ fontFamily, fontSize: px(fontSize), fontWeight, lineHeight: px(lineHeightPx), letterSpacing: px(letterSpacing) });

/**
 * Read the resolved values of bound Variables and of the file's own styles from layers. The Variables REST API depends on the
 * Figma plan, but every bound layer carries both the Variable ID and its current value.
 */
function observedValues(root, styles) {
  const observed = new Map();
  function record(id, type, value, node) {
    if (!id) return;
    if (!observed.has(id)) observed.set(id, []);
    observed.get(id).push({ type, value, node: `${node.name} (${node.id})` });
  }
  function visit(node) {
    for (const fill of node.fills ?? []) {
      // A translucent paint does not show the Variable's own value.
      if (fill.visible === false || (fill.opacity ?? 1) !== 1) continue;
      const value = solidColor(fill);
      if (value) record(fill.boundVariables?.color?.id, 'color', value, node);
    }
    for (const stroke of node.strokes ?? []) {
      const value = (stroke.opacity ?? 1) === 1 ? solidColor(stroke) : null;
      if (value) record(stroke.boundVariables?.color?.id, 'color', value, node);
    }
    for (const field of Object.keys(SPACING_PROPERTIES)) {
      record(node.boundVariables?.[field]?.id, 'dimension', px(node[field] ?? 0), node);
    }
    ['TOP_LEFT', 'TOP_RIGHT', 'BOTTOM_RIGHT', 'BOTTOM_LEFT'].forEach((corner, index) => {
      const radius = node.rectangleCornerRadii?.[index] ?? node.cornerRadius ?? 0;
      record(node.boundVariables?.rectangleCornerRadii?.[`RECTANGLE_${corner}_CORNER_RADIUS`]?.id, 'dimension', px(radius), node);
    });
    for (const [list, name] of PAINT_STYLES) {
      const id = paintStyle(node, list, name);
      const paint = stylePaint(node[list]);
      if (paint && isLocalStyle(styles, id)) record(id, 'color', solidColor(paint), node);
    }
    if (node.type === 'TEXT' && isLocalStyle(styles, node.styles?.text)) record(node.styles.text, 'typography', typography(node.style), node);
    for (const child of node.children ?? []) visit(child);
  }
  visit(root);
  return observed;
}

const show = (value) => typeof value === 'string' ? value : JSON.stringify(value);
const same = (a, b) => typeof a === 'string' && typeof b === 'string' ? a.toUpperCase() === b.toUpperCase() : isDeepStrictEqual(a, b);

/**
 * Compare the tokens of one Figma file with the values that its layers currently resolve to.
 * styles is the styles map of the file response.
 */
export function compareTokens(tokens, root, fileKey, styles = {}) {
  const observed = observedValues(root, styles);
  const linked = linkedTokens(tokens).filter((token) => token.fileKey === fileKey);
  const changes = [];
  const unused = [];
  for (const token of linked) {
    const uses = observed.get(token.id);
    if (!uses) { unused.push(token); continue; }
    const other = uses.find((use) => use.type !== token.type || !same(use.value, uses[0].value));
    if (other) {
      throw new Error(`Token ${token.name} (${token.id}) has more than one value: ${show(uses[0].value)} in ${uses[0].node}, ${show(other.value)} in ${other.node}. Variable modes are not supported.`);
    }
    if (!same(uses[0].value, token.value)) changes.push({ ...token, next: uses[0].value });
  }
  const known = new Set(linked.map((token) => token.id));
  const unregistered = [...observed].filter(([id]) => !known.has(id)).map(([id, uses]) => ({ id, ...uses[0], ...(styles[id] ? { style: styles[id].name, mixed: uses.some((use) => !same(use.value, uses[0].value)) } : {}) }));
  return { changes, unused, unregistered };
}

/** A value as it is written on the token's line. */
export const tokenValueText = (value) => value && typeof value === 'object' && !Array.isArray(value)
  ? `{ ${Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${tokenValueText(item)}`).join(', ')} }`
  : JSON.stringify(value);

/** A token file with one token on each line, as updateTokenSource needs it. */
function tokenFileText(tokens) {
  const print = (entry, indent) => !entry || typeof entry !== 'object' || entry.$type ? tokenValueText(entry)
    : `{\n${Object.entries(entry).map(([key, item]) => `${indent}  ${JSON.stringify(key)}: ${print(item, `${indent}  `)}`).join(',\n')}\n${indent}}`;
  return `${print(tokens, '')}\n`;
}

/** Primary/500 becomes primary-500. */
const styleTokenName = (style) => style.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/**
 * Add a token for every style in unregistered, named after the style. source is null when the project has no tokens yet.
 * A style stays unregistered when its name is taken or when it has more than one value.
 */
export function addStyleTokens(source, unregistered, fileKey) {
  const tokens = JSON.parse(source ?? '{}');
  const added = [];
  const left = [];
  for (const item of unregistered) {
    const name = item.style && !item.mixed ? styleTokenName(item.style) : '';
    const group = Object.hasOwn(tokens, item.type) ? tokens[item.type] : {};
    if (!name || Object.hasOwn(group, name) || added.some((other) => other.type === item.type && other.key === name)) left.push(item);
    else added.push({ ...item, key: name, name: `${item.type}.${name}` });
  }
  if (!added.length) return { source, added, left };
  added.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  for (const { type, key, value, id } of added) {
    tokens[type] ??= {};
    tokens[type][key] = { $type: type, $value: value, $extensions: { figma: { fileKey, styleId: id } } };
  }
  return { source: tokenFileText(tokens), added, left };
}

/** Replace values in the token file's text so its formatting and order stay as written. */
export function updateTokenSource(source, changes) {
  let next = source;
  for (const { name, fileKey, id, value, next: replacement } of changes) {
    const current = `"$value": ${tokenValueText(value)}`;
    const lines = next.split('\n');
    const matches = lines.flatMap((line, index) => line.includes(`"${id}"`) && line.includes(`"${fileKey}"`) && line.includes(current) ? [index] : []);
    if (matches.length !== 1) throw new Error(`Cannot locate token ${name} on one line of tokens.json`);
    lines[matches[0]] = lines[matches[0]].replace(current, () => `"$value": ${tokenValueText(replacement)}`);
    next = lines.join('\n');
  }
  return next;
}

/** List visible solid fills that no Variable controls. */
export function unboundColors(root) {
  const found = [];
  function visit(node) {
    if (node.visible === false) return;
    for (const fill of [...(node.fills ?? []), ...(node.strokes ?? [])]) {
      const value = fill.visible === false || fill.boundVariables?.color?.id ? null : solidColor(fill);
      if (value) found.push({ node: `${node.name} (${node.id})`, value });
    }
    for (const child of node.children ?? []) visit(child);
  }
  visit(root);
  return found;
}
