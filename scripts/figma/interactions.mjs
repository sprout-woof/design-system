export function visibilityInteractions(root) {
  const targets = new Map();
  const clicks = new Map();

  function visit(node, insideControl = false, visibilityBound = false) {
    const visibleVariable = node.boundVariables?.visible?.id;
    const interactions = node.interactions ?? [];
    const button = (node === root || node.type === 'INSTANCE') && /^Button(?:$|\/|[A-Z])/.test(node.name);
    const control = button || interactions.length > 0;
    if (insideControl && control) throw new Error(`${node.name} (${node.id}): nested interactive controls are not supported`);
    if (visibleVariable && visibilityBound) {
      throw new Error(`${node.name} (${node.id}): nested variable-bound visibility is not supported`);
    }
    if (interactions.length && (visibleVariable || visibilityBound)) {
      throw new Error(`${node.name} (${node.id}): interactions inside variable-bound visibility are not supported`);
    }
    if (visibleVariable) {
      const initial = node.visible !== false;
      if (targets.has(visibleVariable) && targets.get(visibleVariable) !== initial) {
        throw new Error(`${root.name} (${root.id}): conflicting initial visibility for ${visibleVariable}`);
      }
      targets.set(visibleVariable, initial);
    }
    if (interactions.length) {
      if (interactions.length !== 1 || interactions[0].trigger?.type !== 'ON_CLICK') {
        throw new Error(`${node.name} (${node.id}): only one ON_CLICK interaction is supported`);
      }
      const actions = interactions[0].actions ?? [];
      if (!actions.length || actions.some((action) => action.type !== 'SET_VARIABLE' || action.variableValue?.resolvedType !== 'BOOLEAN' || typeof action.variableValue.value !== 'boolean')) {
        throw new Error(`${node.name} (${node.id}): only Boolean SET_VARIABLE actions are supported`);
      }
      const finalValues = new Map(actions.map((action) => [action.variableId, action.variableValue.value]));
      clicks.set(node.id, [...finalValues].map(([variableId, value]) => ({ variableId, value })));
    }
    for (const child of node.children ?? []) visit(child, insideControl || control, visibilityBound || Boolean(visibleVariable));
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
