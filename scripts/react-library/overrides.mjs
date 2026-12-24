// What a project changes about the React components. Used by the server and in the browser, so it must not import Node modules.
// { theme: { primary: '{color.primary}', font: 'Inter' }, components: { Dialog: { 'dialog-title': { text: '#112233', size: '20px' } } } }
// An instance, such as 'Dialog/instance-1' in components, has only what differs from its component.
// A color is '#rrggbb', or a design token such as '{color.primary}', which it then follows.
import { isPart, partSelector } from './parts.mjs';

/** The original colors in theme.css, by name without the leading dashes. */
export function originalColors(css) {
  const root = css.match(/:root \{([^}]*)\}/)?.[1] ?? '';
  return Object.fromEntries([...root.matchAll(/--([a-z-]+):\s*([^;]+);/g)].filter(([, name]) => name !== 'radius').map(([, name, value]) => [name, value.trim()]));
}

/** Colors of a tokens.json file, by token name. */
export const tokenColors = (tokens) => Object.fromEntries(Object.entries(tokens?.color ?? {}).map(([name, { $value }]) => [name, $value.toLowerCase()]));
export const tokenLink = (token) => `{color.${token}}`;
export const linkedToken = (value) => value?.match(/^\{color\.(.+)\}$/)?.[1] ?? null;
/** The CSS color, or undefined when its token is gone, so the original shows. */
export const resolveColor = (value, tokens) => linkedToken(value) ? tokens[linkedToken(value)] : value;

/** Link colors to the token of the same name: primary, and onPrimary for primary-foreground. */
export function matchTokens(names, tokens) {
  const pascal = (name) => name.replace(/(?:^|-)([a-z])/g, (_, letter) => letter.toUpperCase());
  const camel = (name) => pascal(name).replace(/^./, (letter) => letter.toLowerCase());
  return Object.fromEntries(names.flatMap((name) => {
    const token = name.endsWith('-foreground') ? `on${pascal(name.slice(0, -'-foreground'.length))}` : camel(name);
    return tokens[token] ? [[name, tokenLink(token)]] : [];
  }));
}

const isColor = (value, tokens) => linkedToken(value) ? Object.hasOwn(tokens, linkedToken(value)) : /^#[0-9a-f]{6}$/.test(value);
const isFont = (value) => /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,59}$/u.test(value);
const family = (font) => `"${font}", sans-serif`;
/** What can be changed on a part, in the order it is stored. */
const PROPERTIES = {
  text: { css: 'color', valid: isColor, value: resolveColor },
  background: { css: 'background-color', valid: isColor, value: resolveColor },
  border: { css: 'border-color', valid: isColor, value: resolveColor },
  font: { css: 'font-family', valid: isFont, value: family },
  size: { css: 'font-size', valid: (value) => /^\d{1,2}px$/.test(value) && parseInt(value, 10) >= 8, value: String },
  weight: { css: 'font-weight', valid: (value) => /^[1-9]00$/.test(value), value: String },
};

const check = (valid, name, value) => { if (typeof value !== 'string' || !valid(value)) throw new Error(`${name}: "${value}"은(는) 쓸 수 없는 값입니다.`); };
/** In a fixed order, so each change is one line in the file. */
const pick = (from, names) => Object.fromEntries(names.filter((name) => Object.hasOwn(from, name)).map((name) => [name, from[name]]));

/** colors: names in theme.css. */
export function cleanTheme(theme, colors, tokens) {
  for (const [name, value] of Object.entries(theme)) {
    if (name !== 'font' && !colors.includes(name)) throw new Error(`"${name}"은(는) 없는 색 이름입니다.`);
    check((text) => name === 'font' ? isFont(text) : isColor(text, tokens), name, value);
  }
  return pick(theme, [...colors, 'font']);
}

/** The changed parts of one component. */
export function cleanParts(parts, tokens) {
  for (const [part, changes] of Object.entries(parts)) {
    if (!isPart(part)) throw new Error(`"${part}"은(는) 없는 부분입니다.`);
    for (const [name, value] of Object.entries(changes)) check((text) => Object.hasOwn(PROPERTIES, name) && PROPERTIES[name].valid(text, tokens), `${part} ${name}`, value);
  }
  return Object.fromEntries(Object.keys(parts).sort().map((part) => [part, pick(parts[part], Object.keys(PROPERTIES))]).filter(([, changes]) => Object.keys(changes).length));
}

/** A name for an instance that can be told apart from the others of its component. */
export function cleanName(value, others) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!name || name.length > 40) throw new Error('인스턴스 이름은 1~40자로 입력하세요.');
  if (['Original', 'Docs', ...others].some((other) => other.toLowerCase() === name.toLowerCase())) throw new Error(`"${name}"은(는) 이미 있는 이름입니다.`);
  return name;
}

/** The parts of a component, or of an instance, which follows its component wherever it has no value of its own. */
export function mergedParts(components, component) {
  const own = components[component] ?? {};
  const [original, instance] = component.split('/');
  const base = instance ? components[original] ?? {} : {};
  return Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(own)])].map((part) => [part, { ...base[part], ...own[part] }]));
}

/** Only inside one story. Dialogs and toasts are drawn next to it on the page, which names the story in use. */
const within = (story, selector) => `:is([data-react-story="${story}"], body[data-react-story="${story}"] > :not(#storybook-root, #storybook-docs)) ${selector}, body[data-react-story="${story}"] > ${selector}`;

/** What can be used of the colors and font of a project, as [variables, font]. A value that is not valid, such as a token that is gone, leaves the original. */
function themeValues({ font, ...colors }, tokens) {
  const variables = Object.entries(colors).filter(([name, value]) => /^[a-z-]+$/.test(name) && isColor(value, tokens)).map(([name, value]) => `--${name}: ${resolveColor(value, tokens)};`);
  return [variables.join(' '), font && isFont(font) ? family(font) : null];
}

/** place: puts the selector of a part where the changes apply. */
function partRules(parts, tokens, place) {
  return Object.entries(parts).filter(([part]) => isPart(part)).flatMap(([part, changes]) => Object.entries(changes).flatMap(([name, change]) => {
    if (!Object.hasOwn(PROPERTIES, name) || typeof change !== 'string' || !PROPERTIES[name].valid(change, tokens)) return [];
    const selector = partSelector(part);
    const value = PROPERTIES[name].value(change, tokens);
    const rules = [`${place(selector)} { ${PROPERTIES[name].css}: ${value} !important; }`];
    // Keep the response to the pointer, and the arrow of a tooltip in the color of its box.
    if (name === 'background') rules.push(
      `${place(`${selector}:is(button, a):hover`)} { background-color: color-mix(in oklab, ${value} 90%, transparent) !important; }`,
      `${place(`${selector} > span > svg:has(> polygon)`)} { background-color: ${value} !important; fill: ${value} !important; }`,
    );
    return rules;
  }));
}

/** The changes to one component or instance in Storybook, as CSS that wins over its own styles. story: the id of the only story to change. */
export function overridesCss({ theme = {}, components = {} }, component, tokens = {}, story = 'story') {
  const [variables, font] = themeValues(theme, tokens);
  return [
    variables && `:root:root { ${variables} }`,
    font && `body, [data-sonner-toaster] { font-family: ${font} !important; }`,
    ...partRules(mergedParts(components, component), tokens, (selector) => within(story, selector)),
  ].filter(Boolean).join('\n');
}

/** The same for the package, where every part carries the id of its scope, also in a dialog that is drawn elsewhere on the page. */
export function scopeCss(theme, parts, tokens, id) {
  const scope = `[data-scope="${id}"]`;
  const [variables, font] = themeValues(theme, tokens);
  return [
    variables && `${scope}, .scope-${id} { ${variables} }`,
    // Only on the outermost part, so that the parts in it can follow a font of their own box.
    font && `${scope}:not(${scope} *), .scope-${id} { font-family: ${font} !important; }`,
    // Toasts have no data-slot. Their list has the id as a class.
    ...partRules(parts, tokens, (selector) => selector.startsWith('[data-slot=') ? `${scope}${selector}` : `.scope-${id} ${selector}`),
  ].filter(Boolean).join('\n');
}
