import { useInsertionEffect, type ComponentType } from 'react';
import css from './theme.css?inline';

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
