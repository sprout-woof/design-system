import { useInsertionEffect, useSyncExternalStore, type ComponentType } from 'react';
import { overridesCss, tokenColors } from '../../scripts/react-library/overrides.mjs';
import { saved, type Overrides } from './saved';
import css from './theme.css?inline';

const tokens = import.meta.glob<object>('../../design-data/*/tokens.json', { eager: true, import: 'default' });

let users = 0;
let sheet: HTMLStyleElement | null = null;

/** Tailwind resets every element on the page, so its styles exist only while a story of this library is shown. */
export function withTheme(Story: ComponentType) {
  useInsertionEffect(() => {
    users += 1;
    if (!sheet) {
      sheet = document.createElement('style');
      sheet.textContent = css;
      document.head.append(sheet);
    }
    return () => {
      users -= 1;
      if (users) return;
      sheet?.remove();
      sheet = null;
    };
  }, []);
  return <Story />;
}

// Changes that are being tried out and are not saved yet, by project.
const drafts = new Map<string, Overrides>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function setDraft(directory: string, overrides: Overrides) {
  drafts.set(directory, overrides);
  listeners.forEach((listener) => listener());
}

export const projectTokens = (directory: string): Record<string, string> => tokenColors(tokens[`../../design-data/${directory}/tokens.json`]);
export const savedOverrides = (directory: string): Overrides => saved[directory] ?? {};

/** The theme with what one project changes about a component. The styles are on the page, because dialogs and tooltips are drawn outside the story. */
export const withProject = (directory: string, component: string) => function ProjectTheme(Story: ComponentType) {
  const overrides = useSyncExternalStore(subscribe, () => drafts.get(directory)) ?? savedOverrides(directory);
  const text = overridesCss(overrides, component, projectTokens(directory));
  useInsertionEffect(() => {
    const style = document.createElement('style');
    style.textContent = text;
    document.head.append(style);
    return () => style.remove();
  }, [text]);
  return withTheme(Story);
};
