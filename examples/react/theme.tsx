import { useInsertionEffect, useLayoutEffect, useSyncExternalStore, type ComponentType } from 'react';
import type { StoryContext } from '@storybook/react-vite';
import { overridesCss, tokenColors } from '../../scripts/react-library/overrides.mjs';
import { currentView, drafts, saved, subscribe, type Overrides } from './saved';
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

export const projectTokens = (directory: string): Record<string, string> => tokenColors(tokens[`../../design-data/${directory}/tokens.json`]);
export const savedOverrides = (directory: string): Overrides => saved[directory] ?? {};

/** The theme with what one project changes about a component. The styles are on the page, because dialogs and tooltips are drawn outside the story. */
export const withProject = (directory: string, component: string) => function ProjectTheme(Story: ComponentType, { id, viewMode, parameters }: Pick<StoryContext, 'id' | 'viewMode' | 'parameters'>) {
  const overrides = useSyncExternalStore(subscribe, () => drafts.get(directory)) ?? savedOverrides(directory);
  const view = useSyncExternalStore(subscribe, currentView);
  const text = overridesCss(overrides, view ?? (parameters.reactInstance ? `${component}/${parameters.reactInstance}` : component), projectTokens(directory), id);
  useInsertionEffect(() => {
    const style = document.createElement('style');
    style.textContent = text;
    document.head.append(style);
    return () => style.remove();
  }, [text]);
  // Docs shows several stories, so the one that is used last owns the dialogs and toasts.
  const use = () => { document.body.dataset.reactStory = id; };
  useLayoutEffect(() => { if (viewMode === 'story') use(); }, [id, viewMode]);
  return <div data-react-story={id} style={{ display: 'contents' }} onPointerOverCapture={use} onFocusCapture={use}>{withTheme(Story)}</div>;
};
