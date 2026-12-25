import { visibleTree } from '../source/nodes.mjs';

export function tokenIssues(node, variables) {
  const issues = [];
  function visit(current) {
    for (const fill of current.fills ?? []) {
      if (fill.type !== 'SOLID' || fill.visible === false) continue;
      if (!variables.has(fill.boundVariables?.color?.id)) {
        issues.push(`${current.name} (${current.id}): fill color must use a registered Figma Variable or style`);
      }
    }
    if (current.cornerRadius > 0) {
      const ids = ['TOP_LEFT', 'TOP_RIGHT', 'BOTTOM_LEFT', 'BOTTOM_RIGHT']
        .map((corner) => current.boundVariables?.rectangleCornerRadii?.[`RECTANGLE_${corner}_CORNER_RADIUS`]?.id);
      if (!ids.every((id) => id && id === ids[0] && variables.has(id))) {
        issues.push(`${current.name} (${current.id}): corner radius must use a registered Figma Variable`);
      }
    }
    for (const child of current.children ?? []) visit(child);
  }
  visit(visibleTree(node));
  return issues;
}
