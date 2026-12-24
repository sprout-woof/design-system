const REGISTRY = 'https://ui.shadcn.com/r';
export const STYLE = 'new-york-v4';

// Listed by the registry, but without a component or an example in this style.
export const UNAVAILABLE = new Set(['attachment', 'bubble', 'chart', 'code-block', 'direction', 'form', 'marker', 'message', 'message-scroller', 'questionnaire', 'toast', 'trace']);

/** Read one JSON file of the shadcn/ui registry. */
export async function readRegistry(path) {
  const response = await fetch(`${REGISTRY}/${path}.json`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`shadcn/ui 목록에서 ${path}을(를) 읽지 못했습니다 (HTTP ${response.status}).`);
  return response.json();
}

/** Imports between registry files become relative, so no path alias is needed. */
export function localImports(source) {
  return source.replace(/(['"])@\/registry\/[^/'"]+\/(ui|hooks|lib)\/([a-z0-9-]+)\1/g, '$1../$2/$3$1');
}
