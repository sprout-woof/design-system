function solidColor(fill) {
  if (!fill || fill.type !== 'SOLID' || fill.visible === false) return null;
  const { r, g, b, a = 1 } = fill.color ?? {};
  if ([r, g, b].some((part) => typeof part !== 'number')) return null;
  const hex = [r, g, b].map((part) => Math.round(part * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  const alpha = (fill.opacity ?? 1) * a;
  return alpha === 1 ? `#${hex}` : `rgba(${[r, g, b].map((part) => Math.round(part * 255)).join(', ')}, ${Number(alpha.toFixed(3))})`;
}

export function fillColor(node, variables) {
  const fill = node.fills?.find((item) => item.type === 'SOLID' && item.visible !== false);
  const id = fill?.boundVariables?.color?.id;
  return (id && variables.get(id)) || solidColor(fill);
}

export function tokenVariables(tokens) {
  const variables = new Map();
  const declarations = [];
  function walk(value, path = []) {
    for (const [key, entry] of Object.entries(value)) {
      if (key.startsWith('$')) continue;
      const next = [...path, key];
      if (entry.$type && entry.$value) {
        const cssName = `--sprout-${next.join('-')}`;
        declarations.push(`  ${cssName}: ${entry.$value};`);
        const id = entry.$extensions?.figma?.variableId;
        if (id) variables.set(id, `var(${cssName})`);
      } else if (entry && typeof entry === 'object') walk(entry, next);
    }
  }
  walk(tokens);
  return { variables, css: `:root {\n${declarations.join('\n')}\n}\n` };
}
