import { convertNode } from './react.mjs';

/** Drop what differs for every node: the source comment and the "I<instance>;" prefix on layer IDs. */
function comparable(tsx, prefix) {
  return tsx.replace(/^\/\*\*.*\*\/\n/m, '')
    .replaceAll(`data-figma-node-id="${prefix}`, 'data-figma-node-id="');
}

/** True when the instance renders exactly like its source component. */
export function matchesComponent(instance, component, variables, fileKey) {
  if (instance.type !== 'INSTANCE' || component.type !== 'COMPONENT') return false;
  if (instance.componentId !== component.id || instance.name !== component.name) return false;
  const renderedComponent = convertNode(component, variables, false, fileKey);
  const renderedInstance = convertNode(instance, variables, false, fileKey, renderedComponent.name);
  return renderedInstance.css === renderedComponent.css
    && comparable(renderedInstance.tsx, `I${instance.id};`) === comparable(renderedComponent.tsx, 'I');
}
