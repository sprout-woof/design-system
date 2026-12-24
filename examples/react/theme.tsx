import { useInsertionEffect, type ComponentType } from 'react';
import { resolveColors, tokenColors } from '../../scripts/react-library/colors.mjs';
import css from './theme.css?inline';

const changes = import.meta.glob<Record<string, string>>('./projects/*/colors.json', { eager: true, import: 'default' });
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

/** Set colors on the page itself, because dialogs and tooltips are drawn outside the story. */
export function useColors(colors: Record<string, string>) {
  useInsertionEffect(() => {
    const { style } = document.documentElement;
    for (const [name, value] of Object.entries(colors)) style.setProperty(`--${name}`, value);
    return () => { for (const name of Object.keys(colors)) style.removeProperty(`--${name}`); };
  }, [JSON.stringify(colors)]);
}

/** The theme with the colors that one project changes. */
export const withProject = (directory: string) => function ProjectTheme(Story: ComponentType) {
  useColors(resolveColors(changes[`./projects/${directory}/colors.json`] ?? {}, tokenColors(tokens[`../../design-data/${directory}/tokens.json`])));
  return withTheme(Story);
};
