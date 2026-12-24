import { calendarCode, calendarParts } from './calendar.mjs';
import { visibleTree } from './nodes.mjs';

/**
 * Components whose look comes from Figma and whose behavior comes from the first part of their name.
 * text: layer that must exist as text, and its prop. buttons: layer names that become working buttons.
 */
const KINDS = {
  Snackbar: { text: ['Message', 'children'], buttons: ['Close', 'Action'] },
  Banner: { required: ['Close'], buttons: ['Close', 'Action'] },
  Dialog: { text: ['Title', 'title'], buttons: ['Close', 'Cancel', 'Confirm'] },
  Tooltip: { text: ['Text', 'text'], buttons: [] },
  Calendar: { required: ['Previous', 'Next'], buttons: ['Previous', 'Next'] },
};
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
  const calendar = kind === 'Calendar' ? calendarParts(node) : null;
  return {
    kind,
    texts,
    buttons,
    buttonNames: spec.buttons,
    closes: roles.filter((role) => CLOSING.includes(role)),
    calendar,
    drawsIcon: ({ id }) => drawn.has(id),
    events: calendar ? ['onValueChange'] : [...(kind === 'Tooltip' ? [] : ['onClose']), ...roles.filter((role) => !CLOSING.includes(role)).map((role) => `on${role}`)],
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

const CLOSE_STATE = `  const [open, setOpen] = useState(true);
  function close() { setOpen(false); onClose?.(); }
`;

/** Code around the drawn layers of each kind. root is the generated class of the outermost element. */
export function behaviorCode({ kind, events, calendar }, root) {
  if (calendar) return calendarCode(calendar);
  const callbacks = events.map((event) => `${event}?: () => void`);
  switch (kind) {
    case 'Snackbar':
      return {
        about: 'Closes itself after duration milliseconds, except while the pointer or focus is on it. 0 keeps it open. Mount it again to show it again.',
        element: 'div', values: ['useEffect', 'useRef', 'useState'],
        types: ['duration?: number', ...callbacks],
        parameters: ['duration = 4000', ...events],
        state: `${CLOSE_STATE}  const [paused, setPaused] = useState(false);
  const latest = useRef(close);
  useEffect(() => { latest.current = close; });
  useEffect(() => {
    if (!open || paused || !(duration > 0)) return;
    const timer = setTimeout(() => latest.current(), duration);
    return () => clearTimeout(timer);
  }, [open, paused, duration]);
  if (!open) return null;
`,
        attributes: ` role="status" {...props}`,
        handlers: ' onMouseEnter={(event) => { setPaused(true); props.onMouseEnter?.(event); }} onMouseLeave={(event) => { setPaused(false); props.onMouseLeave?.(event); }} onFocus={(event) => { setPaused(true); props.onFocus?.(event); }} onBlur={(event) => { setPaused(false); props.onBlur?.(event); }}',
        position: ['position: fixed;', 'left: 50%;', 'bottom: 24px;', 'transform: translateX(-50%);', 'z-index: 1000;', 'max-width: calc(100vw - 32px);'],
        css: '',
        close: 'close',
      };
    case 'Banner':
      return {
        about: 'Closes when the close button is pressed. Mount it again to show it again.',
        element: 'div', values: ['useState'], types: callbacks, parameters: events,
        state: `${CLOSE_STATE}  if (!open) return null;\n`,
        attributes: ' {...props}', handlers: '', position: null, css: '', close: 'close',
      };
    case 'Dialog':
      return {
        about: 'Modal dialog shown while open is true. The close buttons, Escape, and a press outside call onClose; set open to false there.',
        element: 'dialog', values: ['useEffect', 'useId', 'useRef'],
        types: ['open?: boolean', ...callbacks],
        parameters: ['open = false', ...events],
        state: `  const titleId = useId();
  const root = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = root.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  function pressOutside(event: MouseEvent<HTMLDialogElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (event.target === event.currentTarget && !inside) onClose?.();
  }
`,
        typeImports: ['MouseEvent'],
        attributes: ' aria-labelledby={titleId} {...props} ref={root}',
        // Browsers may close the dialog on a second Escape without asking, so onClose is also reported from the close event.
        handlers: ' onMouseDown={(event) => { pressOutside(event); props.onMouseDown?.(event); }} onCancel={(event) => { if (event.target !== event.currentTarget) return; event.preventDefault(); onClose?.(); }} onClose={(event) => { if (open && event.target === event.currentTarget) onClose?.(); }}',
        // The browser places a modal dialog itself.
        position: ['margin: auto;', 'max-width: calc(100vw - 32px);', 'max-height: calc(100vh - 32px);'],
        css: `.${root}:not([open]) {\n  display: none;\n}\n\n.${root}::backdrop {\n  background-color: rgba(0, 0, 0, 0.5);\n}`,
        reset: true,
        close: '() => onClose?.()',
      };
    default:
      return {
        about: 'Shows text while the pointer or keyboard focus is on children. className and style apply to the bubble.',
        element: 'span', values: ['cloneElement', 'useId', 'useState'],
        types: ['children: ReactElement<{ \'aria-describedby\'?: string }>', "placement?: 'top' | 'bottom'"],
        typeImports: ['ReactElement'],
        parameters: ['children', "placement = 'top'"],
        state: `  const id = useId();
  const [open, setOpen] = useState(false);
`,
        attributes: ' {...props} role="tooltip" id={id} data-placement={placement}',
        handlers: '',
        position: ['position: absolute;', 'left: 50%;', 'transform: translateX(-50%);', 'z-index: 1000;'],
        css: `.${root}-anchor {\n  position: relative;\n  display: inline-block;\n}\n\n.${root}[data-placement="top"] {\n  bottom: calc(100% + 8px);\n}\n\n.${root}[data-placement="bottom"] {\n  top: calc(100% + 8px);\n}\n\n.${root}::after {\n  content: "";\n  position: absolute;\n  inset: -8px 0;\n  z-index: -1;\n}`,
        wrap: (jsx) => `<span className="${root}-anchor" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}>\n  {cloneElement(children, { 'aria-describedby': open ? id : undefined })}\n  {open && ${jsx}}\n</span>`,
      };
  }
}
