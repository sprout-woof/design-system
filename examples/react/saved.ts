import type { overridesCss } from '../../scripts/react-library/overrides.mjs';

export type Overrides = NonNullable<Parameters<typeof overridesCss>[0]>;
export const SAVED = 'react-library-saved';

const files = import.meta.glob<Overrides>('./projects/*/overrides.json', { eager: true, import: 'default' });
/** What each project changes, by file. Saving updates this object in place, so an open dialog stays open. */
export const saved: Record<string, Overrides> = import.meta.hot?.data.saved ?? {};
Object.assign(saved, files);

if (import.meta.hot) {
  if (import.meta.hot.data.saved) window.dispatchEvent(new Event(SAVED));
  import.meta.hot.data.saved = saved;
  import.meta.hot.accept();
}
