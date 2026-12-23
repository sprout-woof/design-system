import { convertNode } from './react.mjs';

function withoutSourceComment(tsx) {
  return tsx.replace(/^\/\*\*.*\*\/\n/m, '');
}

export function canReuseComponent(instance, component, variables, fileKey) {
  if (instance.type !== 'INSTANCE' || component.type !== 'COMPONENT') return false;
  if (instance.componentId !== component.id || instance.name !== component.name) return false;
  const renderedComponent = convertNode(component, variables, false, fileKey);
  const renderedInstance = convertNode(instance, variables, false, fileKey, renderedComponent.name);
  return renderedInstance.css === renderedComponent.css
    && withoutSourceComment(renderedInstance.tsx) === withoutSourceComment(renderedComponent.tsx);
}
