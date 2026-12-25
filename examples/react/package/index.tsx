import { useId, type ReactNode } from 'react';
import { mergedParts, scopeCss, tokenColors } from '../../../scripts/react-library/overrides.mjs';
import library from '../library.json';
import { saved } from '../saved';
import { Scope } from './scope';
import '../theme.css';

const tokenFiles = import.meta.glob<object>('../../../design-data/*/tokens.json', { eager: true, import: 'default' });
const tokens = Object.fromEntries(Object.entries(tokenFiles).map(([path, file]) => [path.split('/').at(-2)!, tokenColors(file)]));

/** Changed parts, such as { 'dialog-title': { text: '#dc2626', size: '20px' } }. A color can be a design token: '{color.primary}'. */
export type PartOverrides = Record<string, Record<string, string>>;

export interface ReactDesign {
  project: string;
  /** The component to import, as in '@sprout-woof/design-system/react/dialog'. */
  component: string;
  /** null for the original, or the id of the instance, which stays the same when it is renamed. */
  instance: string | null;
  name: string;
  /** Everything that differs from the component without changes, also for an instance. Save this with the component. */
  overrides: PartOverrides;
}

const pascal = (name: string) => name.replace(/(?:^|-)([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());

/** Every component as each project designed it, and its instances. */
export const reactCatalog: ReactDesign[] = Object.entries(library.projects).flatMap(([project, components]) => components.flatMap((component) => {
  const { components: parts = {}, instances = {} } = saved[project] ?? {};
  const design = (key: string, instance: string | null, name: string): ReactDesign => ({ project, component, instance, name, overrides: mergedParts(parts, key) });
  return [
    design(pascal(component), null, 'Original'),
    ...Object.entries(instances).filter(([key]) => key.startsWith(`${pascal(component)}/`)).map(([key, name]) => design(key, key.split('/')[1], name)),
  ];
}));

export interface DesignScopeProps {
  /** Whose colors, font and design tokens to use. */
  project: string;
  /** The changes of this component, from reactCatalog or as saved. Values that are not valid are left out. */
  overrides?: PartOverrides;
  children: ReactNode;
}

/** Gives the components in it the look of a project and their own changes. Dialogs, tooltips and toasts keep it too. */
export function DesignScope({ project, overrides = {}, children }: DesignScopeProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '-');
  return <Scope value={id}><style>{scopeCss(saved[project]?.theme ?? {}, overrides, tokens[project] ?? {}, id)}</style>{children}</Scope>;
}
