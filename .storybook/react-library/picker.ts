import { addons } from 'storybook/preview-api';
import css from '../../examples/react/theme.css?raw';
import { SAVED, setDraft } from '../../examples/react/saved';
import { projectTokens, savedOverrides } from '../../examples/react/theme';
import { originalColors } from '../../scripts/react-library/overrides.mjs';
import { partAt, partSelector } from '../../scripts/react-library/parts.mjs';
import { CONTEXT, EDIT, PICKER_READY, SELECTED, type Edit, type ProjectContext, type SelectedPart } from './constants';

const sources = Object.values(import.meta.glob<string>('../../examples/react/{ui,demos}/*.tsx', { eager: true, query: '?raw', import: 'default' })).join('\n');
const figmaStyles = import.meta.glob<string>('../../examples/figma/**/*.css', { eager: true, query: '?raw', import: 'default' });

const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
/** Any CSS color as #rrggbb, or null when nothing of it shows. */
function hex(color: string) {
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = canvas.getImageData(0, 0, 1, 1).data;
  return alpha ? `#${[red, green, blue].map((part) => part.toString(16).padStart(2, '0')).join('')}` : null;
}

const colors = Object.fromEntries(Object.entries<string>(originalColors(css))
  // A color that no added component uses would change nothing.
  .filter(([name]) => ['background', 'foreground', 'border'].includes(name) || new RegExp(`-${name}(?![a-z-])`).test(sources))
  .map(([name, value]) => [name, hex(value) ?? '#ffffff']));
const context = (project: string): ProjectContext => ({
  project, colors, saved: savedOverrides(project), tokens: projectTokens(project),
  fonts: [...new Set(Object.entries(figmaStyles).filter(([path]) => path.split('/')[4] === project)
    .flatMap(([, text]) => [...text.matchAll(/font-family:\s*"?([^",;]+)/g)].map(([, font]) => font.trim())))].sort(),
});

let edit: Edit = { project: null };
let selected: Element | null = null;
let hovered: string | null = null;
/** Set while a part of a tooltip or toast is selected: it must not close when the pointer goes to the panel. */
let held = false;
const marks = document.createElement('style');

const channel = addons.getChannel();
const layer = (element: Element) => !element.closest('#storybook-root, #storybook-docs');

function mark() {
  const { project, part } = edit;
  marks.textContent = project ? [
    hovered && hovered !== part && `${partSelector(hovered)} { outline: 1px dashed #7c3aed !important; outline-offset: 1px !important; }`,
    part && `${partSelector(part)} { outline: 2px solid #7c3aed !important; outline-offset: 1px !important; }`,
    '.sample-boundary:hover { outline: none; }',
  ].filter(Boolean).join('\n') : '';
  if (!marks.isConnected) document.head.append(marks);
}

function measure() {
  const { part } = edit;
  if (!part) return;
  if (!selected?.isConnected || !selected.matches(partSelector(part))) selected = document.querySelector(partSelector(part));
  if (!selected) return;
  const style = getComputedStyle(selected);
  let behind: string | null = null;
  for (let element: Element | null = selected; element && !behind; element = element.parentElement) behind = hex(getComputedStyle(element).backgroundColor);
  const hasText = Boolean(selected.textContent?.trim() || selected.querySelector('svg') || selected.matches('input, textarea, svg'));
  const measured: SelectedPart = {
    part, behind: behind ?? '#ffffff',
    text: hasText ? hex(style.color) : null,
    background: hex(style.backgroundColor),
    border: parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth) > 0 ? hex(style.borderTopColor) : null,
    font: style.fontFamily, size: Math.round(parseFloat(style.fontSize)), weight: style.fontWeight,
  };
  channel.emit(SELECTED, measured);
}

let timer = 0;
channel.on(EDIT, (next: Edit) => {
  if (next.project && next.project !== edit.project) channel.emit(CONTEXT, context(next.project));
  edit = next;
  if (!next.part) held = false;
  if (next.project && next.overrides) setDraft(next.project, next.overrides, next.view ?? null);
  if (!next.project) hovered = null;
  mark();
  // Colors change over a moment, so look when that is done.
  window.clearTimeout(timer);
  timer = window.setTimeout(measure, 250);
});

window.addEventListener(SAVED, () => { if (edit.project) channel.emit(CONTEXT, context(edit.project)); });

const block = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };

// What closes a dialog or toast. It still does, and the button that opened it opens it again.
const CLOSES = '[data-slot$="-close"], [data-slot$="-cancel"], [data-slot$="-overlay"], [data-sonner-toast] [data-button]';

/** Pressing inside an open dialog, tooltip or toast only selects, and so does a date. Anything else also works as usual. */
function press(event: Event) {
  // A story that opens its own dialog is not the developer.
  if (!event.isTrusted) return;
  const found = edit.project && event.target instanceof Element ? partAt(event.target) : null;
  const quiet = found && (layer(found.element) ? !found.element.matches(CLOSES) : found.element.matches('[data-day]'));
  if (quiet) block(event);
  // On the way down, because pressing next to a dialog already closes it then.
  if (event.type !== 'pointerdown') return;
  if (!found) { held = false; return; }
  held = Boolean(quiet) && layer(found.element);
  selected = found.element;
  edit = { ...edit, part: found.key };
  mark();
  measure();
}
for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) window.addEventListener(type, press, true);
window.addEventListener('pointerover', (event) => {
  if (!edit.project) return;
  const next = event.target instanceof Element ? partAt(event.target)?.key ?? null : null;
  if (next !== hovered) { hovered = next; mark(); }
}, true);
for (const type of ['pointerout', 'mouseout', 'pointermove', 'mousemove']) window.addEventListener(type, (event) => {
  if (edit.project && held) event.stopImmediatePropagation();
}, true);

// After a reload the panel has to say again what it edits.
channel.emit(PICKER_READY);
