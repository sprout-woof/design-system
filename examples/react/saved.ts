type Changes = Record<string, string>;
/** What a project changes: colors and font of everything, and parts of each component. */
export interface Overrides { theme?: Changes; components?: Record<string, Record<string, Changes>> }
export const SAVED = 'react-library-saved';

const themes = import.meta.glob<Changes>('./projects/*/theme.json', { eager: true, import: 'default' });
const components = import.meta.glob<Record<string, Changes>>('./projects/*/*/overrides.json', { eager: true, import: 'default' });

/** By project. Saving updates this object in place, so an open dialog stays open. */
export const saved: Record<string, Required<Overrides>> = import.meta.hot?.data.saved ?? {};
for (const project of Object.keys(saved)) delete saved[project];
const project = (path: string) => saved[path.split('/')[2]] ??= { theme: {}, components: {} };
for (const [path, theme] of Object.entries(themes)) project(path).theme = theme;
for (const [path, parts] of Object.entries(components)) project(path).components[path.split('/')[3]] = parts;

if (import.meta.hot) {
  if (import.meta.hot.data.saved) window.dispatchEvent(new Event(SAVED));
  import.meta.hot.data.saved = saved;
  import.meta.hot.accept();
}
