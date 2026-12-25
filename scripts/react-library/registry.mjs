// Also used in the browser, so it must not import Node modules.
const SITE = 'https://ui.shadcn.com';
const REGISTRY = `${SITE}/r`;
export const STYLE = 'new-york-v4';

// Listed by the registry, but without a component or an example in this style.
const UNAVAILABLE = new Set(['attachment', 'bubble', 'chart', 'code-block', 'direction', 'form', 'marker', 'message', 'message-scroller', 'questionnaire', 'toast', 'trace']);

// Its example can be added, but the site has no page that shows only the example.
const NO_PREVIEW = new Set(['sidebar']);

export const docsUrl = (name) => `${SITE}/docs/components/radix/${name}`;
/** A page with only the example, in the style that is added. null when there is none. */
const previewUrl = (name) => NO_PREVIEW.has(name) ? null : `${SITE}/view/${STYLE}/${name}-demo`;

/** What can be added, from the index of the registry. added: names that the project already has. */
export const componentList = (index, added) => index.map(({ name }) => name).filter((name) => /^[a-z0-9-]+$/.test(name) && !UNAVAILABLE.has(name))
  .map((name) => ({ name, added: added.includes(name), docs: docsUrl(name), preview: previewUrl(name) }));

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
