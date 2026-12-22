export function visibilityInteractions(root) {
  const targets = new Map();
  const clicks = new Map();

  function visit(node) {
    const visibleVariable = node.boundVariables?.visible?.id;
    if (visibleVariable) {
      const initial = node.visible !== false;
      if (targets.has(visibleVariable) && targets.get(visibleVariable) !== initial) {
        throw new Error(`${root.name} (${root.id}): conflicting initial visibility for ${visibleVariable}`);
      }
      targets.set(visibleVariable, initial);
    }
    const interactions = node.interactions ?? [];
    if (interactions.length) {
      if (interactions.length !== 1 || interactions[0].trigger?.type !== 'ON_CLICK') {
        throw new Error(`${node.name} (${node.id}): only one ON_CLICK interaction is supported`);
      }
      const actions = interactions[0].actions ?? [];
      if (!actions.length || actions.some((action) => action.type !== 'SET_VARIABLE' || action.variableValue?.resolvedType !== 'BOOLEAN' || typeof action.variableValue.value !== 'boolean')) {
        throw new Error(`${node.name} (${node.id}): only Boolean SET_VARIABLE actions are supported`);
      }
      clicks.set(node.id, actions.map((action) => ({ variableId: action.variableId, value: action.variableValue.value })));
    }
    for (const child of node.children ?? []) visit(child);
  }

  visit(root);
  for (const [nodeId, actions] of clicks) {
    for (const action of actions) {
      if (!targets.has(action.variableId)) {
        throw new Error(`${root.name} (${root.id}): ${nodeId} changes ${action.variableId}, but no layer binds its visibility`);
      }
    }
  }
  return { targets, clicks };
}
