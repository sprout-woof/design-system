import { SPACING_PROPERTIES } from './mappings.mjs';

export function rgba({ r, g, b, a = 1 } = {}, opacity = 1) {
  if ([r, g, b].some((part) => typeof part !== 'number')) return null;
  const hex = [r, g, b].map((part) => Math.round(part * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  const alpha = opacity * a;
  return alpha === 1 ? `#${hex}` : `rgba(${[r, g, b].map((part) => Math.round(part * 255)).join(', ')}, ${Number(alpha.toFixed(3))})`;
}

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

/** Figma draws the last paint on top. */
export function fillColor(node, variables) {
  return paintColor(node.fills?.findLast((item) => item.type === 'SOLID' && item.visible !== false), variables);
}

/**
 * CSS declarations of a project's tokens, and the CSS variable for each Figma Variable of one file.
 * Variable IDs are only unique inside a file, so tokens of the project's other files are not matched.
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
        declarations.push(`  ${cssName}: ${entry.$value};`);
        const figma = entry.$extensions?.figma;
        if (figma?.variableId && (!fileKey || figma.fileKey === fileKey)) variables.set(figma.variableId, `var(${cssName})`);
      } else if (entry && typeof entry === 'object') walk(entry, next);
    }
  }
  walk(tokens);
  return { variables, css: `:root {\n${declarations.join('\n')}\n}\n` };
}

/** List tokens that name a Figma Variable. */
export function linkedTokens(tokens, path = []) {
  return Object.entries(tokens).flatMap(([key, entry]) => {
    if (key.startsWith('$') || !entry || typeof entry !== 'object') return [];
    if (!entry.$type) return linkedTokens(entry, [...path, key]);
    const { variableId, fileKey } = entry.$extensions?.figma ?? {};
    if (!variableId) return [];
    const name = [...path, key].join('.');
    if (!fileKey) throw new Error(`Token ${name} (${variableId}) needs figma.fileKey, because Variable IDs are only unique inside one file`);
    return [{ name, variableId, fileKey, type: entry.$type, value: entry.$value }];
  });
}

/**
 * Read the resolved values of bound Variables from layers. The Variables REST API depends on the
 * Figma plan, but every bound layer carries both the Variable ID and its current value.
 */
function observedVariables(root) {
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
      record(node.boundVariables?.[field]?.id, 'dimension', `${Number((node[field] ?? 0).toFixed(2))}px`, node);
    }
    ['TOP_LEFT', 'TOP_RIGHT', 'BOTTOM_RIGHT', 'BOTTOM_LEFT'].forEach((corner, index) => {
      const radius = node.rectangleCornerRadii?.[index] ?? node.cornerRadius ?? 0;
      record(node.boundVariables?.rectangleCornerRadii?.[`RECTANGLE_${corner}_CORNER_RADIUS`]?.id, 'dimension', `${Number(radius.toFixed(2))}px`, node);
    });
    for (const child of node.children ?? []) visit(child);
  }
  visit(root);
  return observed;
}

/** Compare the tokens of one Figma file with the values that its layers currently resolve to. */
export function compareTokens(tokens, root, fileKey) {
  const observed = observedVariables(root);
  const linked = linkedTokens(tokens).filter((token) => token.fileKey === fileKey);
  const changes = [];
  const unused = [];
  for (const token of linked) {
    const uses = observed.get(token.variableId);
    if (!uses) { unused.push(token); continue; }
    const other = uses.find((use) => use.type !== token.type || use.value !== uses[0].value);
    if (other) {
      throw new Error(`Token ${token.name} (${token.variableId}) has more than one value: ${uses[0].value} in ${uses[0].node}, ${other.value} in ${other.node}. Variable modes are not supported.`);
    }
    if (uses[0].value.toUpperCase() !== token.value.toUpperCase()) changes.push({ ...token, next: uses[0].value });
  }
  const known = new Set(linked.map((token) => token.variableId));
  const unregistered = [...observed].filter(([id]) => !known.has(id)).map(([variableId, uses]) => ({ variableId, ...uses[0] }));
  return { changes, unused, unregistered };
}

/** Replace values in the token file's text so its formatting and order stay as written. */
export function updateTokenSource(source, changes) {
  let next = source;
  for (const { name, fileKey, variableId, value, next: replacement } of changes) {
    const lines = next.split('\n');
    const matches = lines.flatMap((line, index) => line.includes(`"${variableId}"`) && line.includes(`"${fileKey}"`) && line.includes(`"$value": "${value}"`) ? [index] : []);
    if (matches.length !== 1) throw new Error(`Cannot locate token ${name} on one line of tokens.json`);
    lines[matches[0]] = lines[matches[0]].replace(`"$value": "${value}"`, `"$value": "${replacement}"`);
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
