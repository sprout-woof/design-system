import { visibleTree } from '../source/nodes.mjs';
import { LAYOUT_DIRECTIONS, SPACING_PROPERTIES } from '../source/mappings.mjs';

export function layoutIssues(node, variables) {
  const issues = [];
  function visit(current) {
    if (current.children?.length) {
      if (!LAYOUT_DIRECTIONS[current.layoutMode]) {
        issues.push(`${current.name} (${current.id}): Auto Layout HORIZONTAL or VERTICAL is required`);
      }
      for (const field of Object.keys(SPACING_PROPERTIES)) {
        if ((current[field] ?? 0) !== 0 && !variables.has(current.boundVariables?.[field]?.id)) {
          issues.push(`${current.name} (${current.id}): ${field} must use a registered Figma Variable`);
        }
      }
      for (const child of current.children) {
        if (child.layoutPositioning === 'ABSOLUTE') {
          issues.push(`${child.name} (${child.id}): absolute positioning is not allowed`);
        }
      }
    }
    for (const child of current.children ?? []) visit(child);
  }
  visit(visibleTree(node));
  return issues;
}

export function validateLayout(node, variables) {
  const issues = layoutIssues(node, variables);
  if (issues.length) throw new Error(`Layout validation failed (${issues.length} issue${issues.length === 1 ? '' : 's'}):\n${issues.map((issue) => `- ${issue}`).join('\n')}`);
}
