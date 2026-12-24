type Changes = Record<string, string>;
/** What a project changes: colors and font of everything, and parts of each component ('Dialog') and instance ('Dialog/instance-1'), and the names of the instances. */
export interface Overrides { theme?: Changes; components?: Record<string, Record<string, Changes>>; instances?: Changes }
export const SAVED = 'react-library-saved';

const themes = import.meta.glob<Changes>('./projects/*/theme.json', { eager: true, import: 'default' });
const components = import.meta.glob<Record<string, Changes>>('./projects/*/*/overrides.json', { eager: true, import: 'default' });
const instances = import.meta.glob<{ name: string; parts: Record<string, Changes> }>('./projects/*/*/instances/*.json', { eager: true, import: 'default' });

interface Store { saved: Record<string, Required<Overrides>>; drafts: Map<string, Overrides>; listeners: Set<() => void>; view: string | null }
// Every copy of this module that hot reloading makes shares one store, so an open dialog stays open and follows the panel.
const store: Store = import.meta.hot?.data.store ?? { saved: {}, drafts: new Map(), listeners: new Set(), view: null };
/** saved: by project. drafts: changes that are being tried out and are not saved yet, by project. */
export const { saved, drafts } = store;
export const subscribe = (listener: () => void) => { store.listeners.add(listener); return () => { store.listeners.delete(listener); }; };
/** What the story on view shows instead of its own look: an instance that has no story yet. */
export const currentView = () => store.view;
export function setDraft(project: string, overrides: Overrides, view: string | null) {
  drafts.set(project, overrides);
  store.view = view;
  store.listeners.forEach((listener) => listener());
}

for (const project of Object.keys(saved)) delete saved[project];
const project = (path: string) => saved[path.split('/')[2]] ??= { theme: {}, components: {}, instances: {} };
for (const [path, theme] of Object.entries(themes)) project(path).theme = theme;
for (const [path, parts] of Object.entries(components)) project(path).components[path.split('/')[3]] = parts;
for (const [path, { name, parts }] of Object.entries(instances)) {
  const key = path.replace(/^.*\/([^/]+)\/instances\/(.+)\.json$/, '$1/$2');
  project(path).components[key] = parts;
  project(path).instances[key] = name;
}

if (import.meta.hot) {
  if (import.meta.hot.data.store) window.dispatchEvent(new Event(SAVED));
  import.meta.hot.data.store = store;
  import.meta.hot.accept();
}
