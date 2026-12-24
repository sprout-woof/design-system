// Used by the server and by Storybook in the browser, so it must not import Node modules.
// A project changes a color to '#rrggbb', or to a design token such as '{color.primary}', which it then follows.

/** The original colors in theme.css, by name without the leading dashes. */
export function originalColors(css) {
  const root = css.match(/:root \{([^}]*)\}/)?.[1] ?? '';
  return Object.fromEntries([...root.matchAll(/--([a-z-]+):\s*([^;]+);/g)].filter(([, name]) => name !== 'radius').map(([, name, value]) => [name, value.trim()]));
}

/** Colors of a tokens.json file, by token name. */
export const tokenColors = (tokens) => Object.fromEntries(Object.entries(tokens?.color ?? {}).map(([name, { $value }]) => [name, $value.toLowerCase()]));
export const tokenLink = (token) => `{color.${token}}`;
export const linkedToken = (value) => value.match(/^\{color\.(.+)\}$/)?.[1] ?? null;

/** The changed colors as CSS values. A color whose token is gone is left out, so the original shows. */
export const resolveColors = (changes, tokens) => Object.fromEntries(Object.entries(changes)
  .map(([name, value]) => [name, linkedToken(value) ? tokens[linkedToken(value)] : value]).filter(([, value]) => value));

/** Link colors to the token of the same name: primary, and onPrimary for primary-foreground. */
export function matchTokens(names, tokens) {
  const pascal = (name) => name.replace(/(?:^|-)([a-z])/g, (_, letter) => letter.toUpperCase());
  const camel = (name) => pascal(name).replace(/^./, (letter) => letter.toLowerCase());
  return Object.fromEntries(names.flatMap((name) => {
    const token = name.endsWith('-foreground') ? `on${pascal(name.slice(0, -'-foreground'.length))}` : camel(name);
    return tokens[token] ? [[name, tokenLink(token)]] : [];
  }));
}
