import { visibleTree } from '../../source/nodes.mjs';
import banner from './banner.mjs';
import calendar from './calendar.mjs';
import dialog from './dialog.mjs';
import snackbar from './snackbar.mjs';
import tooltip from './tooltip.mjs';
import { press } from './shared.mjs';

/**
 * Components whose look comes from Figma and whose behavior comes from the first part of their name.
 * To add one, write a file like the others and list it here.
 * text: layer that must exist as text, and its prop. buttons: layer names that become working buttons.
 * overlay: it appears over the page, so inside another component it is only drawn.
 * docs: what its page in Storybook says, see componentDocs: notes are for designers and code for developers.
 * events: callbacks, when they do not follow from the buttons. code: what surrounds the drawn layers. story: how to check it.
 */
const KINDS = { Snackbar: snackbar, Banner: banner, Dialog: dialog, Tooltip: tooltip, Calendar: calendar };
const CLOSING = ['Close', 'Cancel'];
// Buttons that may be an icon: the sign drawn for it, the texts that count as an icon, and its spoken name.
const ICONS = {
  Close: { sign: '×', texts: ['x', 'X', '×', '✕', '✖'], prop: 'closeLabel', label: '닫기' },
  Previous: { sign: '‹', texts: ['<', '‹', '←', '◀', '〈'], prop: 'previousLabel', label: '이전 달' },
  Next: { sign: '›', texts: ['>', '›', '→', '▶', '〉'], prop: 'nextLabel', label: '다음 달' },
};
export const ICON_LABELS = Object.values(ICONS).map(({ prop }) => prop);

const all = (node) => (node.children ?? []).flatMap((child) => [child, ...all(child)]);
const textsIn = (node) => [node, ...all(node)].filter(({ type }) => type === 'TEXT');

/** Whether a component with this name appears over the page. */
export function isOverlay(name) {
  const kind = name.split('/')[0];
  return Object.hasOwn(KINDS, kind) && Boolean(KINDS[kind].overlay);
}

/** The behavior of a Figma node such as Snackbar/Default, or null. Throws when a layer it needs is missing. */
export function behaviorOf(node) {
  const kind = node.name.split('/')[0];
  if (!Object.hasOwn(KINDS, kind)) return null;
  const spec = KINDS[kind];
  const layers = all(visibleTree(node));
  const named = (name) => {
    const matches = layers.filter((layer) => layer.name === name);
    if (matches.length > 1) throw new Error(`${node.name} (${node.id}): expected only one ${name} layer`);
    return matches[0];
  };
  for (const name of spec.required ?? []) if (!named(name)) throw new Error(`${node.name} (${node.id}): a ${name} layer is required`);
  const texts = new Map();
  if (spec.text) {
    const [name, prop] = spec.text;
    const layer = named(name);
    if (layer?.type !== 'TEXT') throw new Error(`${node.name} (${node.id}): a text layer named ${name} is required`);
    texts.set(layer.id, prop);
  }
  const buttons = new Map();
  for (const role of spec.buttons) {
    const layer = named(role);
    if (!layer) continue;
    const labels = textsIn(layer);
    const icon = !labels.length || (labels.length === 1 && ICONS[role]?.texts.includes(labels[0].characters?.trim()));
    if (icon && !ICONS[role]) throw new Error(`${node.name} (${node.id}): the ${role} layer needs a text layer`);
    buttons.set(layer.id, { role, icon: icon ? ICONS[role] : null, label: icon ? null : labels[0].id });
    if (!icon && labels.length === 1) texts.set(labels[0].id, `${role.toLowerCase()}Text`);
  }
  for (const [id] of buttons) {
    const inside = all(layers.find((layer) => layer.id === id)).find((layer) => buttons.has(layer.id));
    if (inside) throw new Error(`${node.name} (${node.id}): ${inside.name} must not be inside another button`);
  }
  const roles = [...buttons.values()].map(({ role }) => role);
  const drawn = new Set(layers.filter(({ id }) => buttons.get(id)?.icon).flatMap((layer) => [layer, ...all(layer)]).map(({ id }) => id));
  return {
    kind,
    docs: spec.docs,
    texts,
    buttons,
    buttonNames: spec.buttons,
    closes: roles.filter((role) => CLOSING.includes(role)),
    calendar: spec.calendar?.(node) ?? null,
    drawsIcon: ({ id }) => drawn.has(id),
    events: spec.events ?? ['onClose', ...roles.filter((role) => !CLOSING.includes(role)).map((role) => `on${role}`)],
  };
}

/** The color of an icon button, which is drawn as a sign in place of its paths. */
export function iconPaint(node) {
  for (const layer of [...all(node), node]) {
    const paint = [...(layer.strokes ?? []), ...(layer.type === 'FRAME' || layer.type === 'INSTANCE' ? [] : layer.fills ?? [])]
      .find(({ type, visible }) => type === 'SOLID' && visible !== false);
    if (paint) return paint;
  }
  return null;
}

/** Code around the drawn layers. root is the generated class of the outermost element. */
export const behaviorCode = (behavior, root) => KINDS[behavior.kind].code(behavior, root);

/** How the stories of a named behavior open, close, and check it. Each keeps a way to show it again. */
export function behaviorStory(node, component) {
  const behavior = behaviorOf(node);
  if (!behavior) return null;
  const shown = visibleTree(node);
  const find = (current, id) => current.id === id ? current : (current.children ?? []).map((child) => find(child, id)).find(Boolean);
  const names = Object.fromEntries([...behavior.buttons.values()].map(({ role, icon, label }) => [role, icon ? icon.label : find(shown, label).characters.trim()]));
  const closing = behavior.closes.map((role) => names[role])[0];
  const others = ['Action', 'Confirm'].filter((role) => names[role]);
  const callOthers = others.flatMap((role) => [`    await userEvent.click(${press(names[role])});`, `    await expect(args.on${role}).toHaveBeenCalled();`]);
  return KINDS[behavior.kind].story({ behavior, component, names, closing, callOthers });
}
