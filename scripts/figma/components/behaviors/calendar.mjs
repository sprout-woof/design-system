import { visibleTree } from '../../source/nodes.mjs';
import { styleFor } from '../../render/styles.mjs';
import { press } from './shared.mjs';

const all = (node) => (node.children ?? []).flatMap((child) => [child, ...all(child)]);
const px = (value) => `${Number(value.toFixed(2))}px`;
/** Day/Default is the same as Day, and Day/Selected the same as DaySelected, so instances need no new names. */
const dayName = (name) => name.replace(/^Day\/Default$/, 'Day').replace('/', '');
// Look of each state, and what it falls back to when Figma does not draw it.
const STATES = [
  ['DayOutside', '[data-outside]', ['opacity: 0.4;']],
  ['DayToday', '[aria-current="date"]', ['font-weight: 700;']],
  ['DaySelected', '[aria-pressed="true"]', ['outline: 2px solid currentColor;', 'outline-offset: -2px;']],
  ['DayDisabled', '[aria-disabled="true"]', ['opacity: 0.3;']],
];
const LOOK = /^(?:color|background-color|border-[a-z]+|box-shadow|opacity|font(?:-[a-z]+)?|line-height|letter-spacing|text-decoration):/;

/** Find the layers a calendar is built from. */
function calendarParts(root) {
  const node = visibleTree(root);
  const layers = all(node);
  const one = (name) => {
    const matches = layers.filter((layer) => layer.name === name);
    if (matches.length !== 1) throw new Error(`${node.name} (${node.id}): expected exactly one ${name} layer`);
    return matches[0];
  };
  const title = one('Title');
  if (title.type !== 'TEXT') throw new Error(`${node.name} (${node.id}): a text layer named Title is required`);
  const weekdays = [one('Weekdays')].flatMap(all).filter(({ type }) => type === 'TEXT').map(({ characters }) => characters.trim());
  if (weekdays.length !== 7) throw new Error(`${node.name} (${node.id}): Weekdays must contain 7 text layers`);
  const days = one('Days');
  const cells = all(days).filter(({ name }) => /^Day(?:$|\/|[A-Z])/.test(name) && dayName(name) !== 'Days');
  const state = (name) => cells.find((cell) => dayName(cell.name) === name);
  const day = state('Day');
  if (!day) throw new Error(`${node.name} (${node.id}): Days must contain a Day layer`);
  for (const cell of cells) if (![cell, ...all(cell)].some(({ type }) => type === 'TEXT')) throw new Error(`${cell.name} (${cell.id}): text is required`);
  return {
    title, days, day, state,
    /** Cells after the first of each kind only show dates, which the component calculates. */
    templates: new Set([day, ...STATES.map(([name]) => state(name))].filter(Boolean).map(({ id }) => id)),
    cells,
    weekStart: /^(?:월|mon|m$)/i.test(weekdays[0]) ? 1 : 0,
    locale: weekdays.some((label) => /[가-힣]/.test(label)) ? 'ko-KR' : 'en-US',
  };
}

function look(cell, variables) {
  const label = [cell, ...all(cell)].find(({ type }) => type === 'TEXT');
  const parent = { layoutMode: 'HORIZONTAL', absoluteBoundingBox: cell.absoluteBoundingBox };
  const own = styleFor(cell, parent, false, variables, cell.type !== 'TEXT').filter((line) => LOOK.test(line) || line.startsWith('border'));
  const text = label === cell ? [] : styleFor(label, parent, false, variables).filter((line) => LOOK.test(line) && !line.startsWith('opacity'));
  return [...own.filter((line) => line !== 'border: 0;'), ...text];
}

/** The rules of the date grid. Its gaps are measured, so any way of laying out the days in Figma works. */
export function calendarRules(parts, className, variables) {
  const { day, cells, state } = parts;
  const box = day.absoluteBoundingBox;
  const gap = (axis, size) => {
    const steps = cells.map(({ absoluteBoundingBox: other }) => other[axis] - box[axis] - box[size]).filter((step) => step > -0.5);
    return px(Math.max(0, steps.length ? Math.min(...steps) : 0));
  };
  const base = look(day, variables);
  const differs = (lines) => {
    const missing = base.filter((line) => /^(?:background-color|box-shadow):/.test(line) && !lines.some((other) => other.split(':')[0] === line.split(':')[0]));
    return [...lines.filter((line) => !base.includes(line)), ...missing.map((line) => `${line.split(':')[0]}: ${line.startsWith('box') ? 'none' : 'transparent'};`)];
  };
  return {
    grid: ['display: grid;', `grid-template-columns: repeat(7, ${px(box.width)});`, `grid-auto-rows: ${px(box.height)};`, `gap: ${gap('y', 'height')} ${gap('x', 'width')};`],
    day: ['box-sizing: border-box;', 'display: flex;', 'align-items: center;', 'justify-content: center;', 'padding: 0;', 'border: 0;', 'cursor: pointer;',
      ...(base.some((line) => line.startsWith('background-color:')) ? [] : ['background-color: transparent;']), ...base],
    css: STATES.map(([name, selector, fallback]) => {
      const cell = state(name);
      const lines = cell ? differs(look(cell, variables)) : fallback;
      return `.${className}${selector} {\n${[...lines, ...(name === 'DayDisabled' ? ['cursor: not-allowed;'] : [])].map((line) => `  ${line}`).join('\n')}\n}`;
    }).join('\n\n'),
  };
}

/** Corner radius belongs to the day itself, not to a state. */
export const dayRadius = (day, variables) => styleFor(day, { layoutMode: 'HORIZONTAL', absoluteBoundingBox: day.absoluteBoundingBox }, false, variables).filter((line) => line.startsWith('border-radius:'));

function calendarCode({ weekStart, locale }) {
  return {
    about: 'Month calendar for choosing one date. Dates are YYYY-MM-DD texts. Pass value to control it, and name to submit it in a form. Arrow keys, Home, End, Page Up, and Page Down move between dates.',
    element: 'div', values: ['useEffect', 'useId', 'useRef', 'useState'], typeImports: ['KeyboardEvent'],
    types: ['value?: string', 'defaultValue?: string', 'onValueChange?: (value: string) => void', 'min?: string', 'max?: string', 'isDateDisabled?: (date: string) => boolean', 'name?: string', 'locale?: string'],
    parameters: ['value', 'defaultValue', 'onValueChange', 'min', 'max', 'isDateDisabled', 'name', `locale = '${locale}'`],
    helpers: `const pad = (part: number) => String(part).padStart(2, '0');
const toText = (date: Date) => \`\${String(date.getFullYear()).padStart(4, '0')}-\${pad(date.getMonth() + 1)}-\${pad(date.getDate())}\`;
const toDate = (text: string) => { const [year, month, day] = text.split('-').map(Number); return new Date(year, month - 1, day); };
const addDays = (text: string, days: number) => { const date = toDate(text); date.setDate(date.getDate() + days); return toText(date); };
/** The same day of another month, or its last day when that month is shorter. */
const addMonths = (text: string, months: number) => {
  const date = toDate(text);
  const last = new Date(date.getFullYear(), date.getMonth() + months + 1, 0);
  return toText(new Date(last.getFullYear(), last.getMonth(), Math.min(date.getDate(), last.getDate())));
};
`,
    state: `  const titleId = useId();
  const today = toText(new Date());
  const [inner, setInner] = useState(defaultValue);
  const selected = value === undefined ? inner : value;
  const clamp = (date: string) => min && date < min ? min : max && date > max ? max : date;
  // The month on screen is the month of the date that the keyboard is on.
  const [focused, setFocused] = useState(() => selected || clamp(today));
  const grid = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => { if (value) setFocused(value); }, [value]);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
  }, [focused]);
  const month = focused.slice(0, 7);
  const first = toDate(\`\${month}-01\`);
  const lead = (first.getDay() - ${weekStart} + 7) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const dates = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, index) => addDays(\`\${month}-01\`, index - lead));
  const isDisabled = (date: string) => Boolean((min && date < min) || (max && date > max) || isDateDisabled?.(date));
  const label = (date: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(toDate(date));
  function choose(date: string) {
    if (isDisabled(date)) return;
    setFocused(date);
    if (date === selected) return;
    setInner(date);
    onValueChange?.(date);
  }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    const weekday = (toDate(focused).getDay() - ${weekStart} + 7) % 7;
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(focused, -1), ArrowRight: () => addDays(focused, 1), ArrowUp: () => addDays(focused, -7), ArrowDown: () => addDays(focused, 7),
      Home: () => addDays(focused, -weekday), End: () => addDays(focused, 6 - weekday), PageUp: () => addMonths(focused, -1), PageDown: () => addMonths(focused, 1),
    };
    if (!moves[event.key]) return;
    event.preventDefault();
    const next = clamp(moves[event.key]());
    if (next === focused) return;
    moveFocus.current = true;
    setFocused(next);
  }
`,
    attributes: ' role="group" aria-labelledby={titleId} {...props}', handlers: '', position: null, css: '',
    clicks: { Previous: '() => setFocused(clamp(addMonths(focused, -1)))', Next: '() => setFocused(clamp(addMonths(focused, 1)))' },
    disabled: { Previous: 'Boolean(min && min.slice(0, 7) >= month)', Next: 'Boolean(max && max.slice(0, 7) <= month)' },
    title: "{new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).format(first)}",
    after: '{name && selected && <input type="hidden" name={name} value={selected} />}',
  };
}

export const daysJsx = (gridClass, dayClass) => `<div className="${gridClass}" ref={grid} onKeyDown={keyDown}>{dates.map((date) => <button key={date} className="${dayClass}" type="button" tabIndex={date === focused ? 0 : -1} aria-label={label(date)} aria-pressed={date === selected} aria-current={date === today ? 'date' : undefined} aria-disabled={isDisabled(date) || undefined} data-outside={date.slice(0, 7) !== month || undefined} onClick={() => choose(date)}>{Number(date.slice(8))}</button>)}</div>`;

export default {
  docs: {
    summary: '날짜 하나를 고르는 한 달 달력입니다.',
    accepts: '`value`, `defaultValue`, `min`, `max`, `isDateDisabled`, `name`, `locale`과 `<div>`의 속성',
    notes: [
      '`Previous`, 글자 `Title`, `Next`, 글자 7개가 든 `Weekdays`, `Day`가 든 `Days`가 필요합니다.',
      '날짜는 직접 계산하므로 한 주만 그려도 됩니다. 선택한 날과 오늘은 `DaySelected`, `DayToday`로 그립니다.',
      '방향키, Home·End, Page Up·Page Down으로 이동합니다.',
    ],
    code: [
      '날짜 값은 `2026-01-15` 형식의 글자입니다.',
    ],
  },
  required: ['Previous', 'Next'],
  buttons: ['Previous', 'Next'],
  events: ['onValueChange'],
  calendar: calendarParts,
  code: ({ calendar }) => calendarCode(calendar),
  story({ behavior, names }) {
    const day = (locale, ...parts) => new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(new Date(...parts));
    const { locale } = behavior.calendar;
    return {
      imports: '', args: "defaultValue: '2026-01-15', onValueChange: fn()", render: '',
      play: [
        `    await userEvent.click(${press(day(locale, 2026, 0, 20))});`,
        "    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-01-20');",
        `    await expect(${press(day(locale, 2026, 0, 20))}).toHaveAttribute('aria-pressed', 'true');`,
        "    await userEvent.keyboard('{PageDown}{ArrowDown}{ArrowDown}');",
        `    await expect(${press(day(locale, 2026, 2, 6))}).toHaveFocus();`,
        `    await userEvent.click(${press(names.Previous)});`,
        `    await userEvent.click(${press(names.Previous)});`,
        `    await userEvent.click(${press(day(locale, 2026, 0, 15))});`,
        "    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-01-15');",
        '    (document.activeElement as HTMLElement).blur();',
      ].join('\n'), extra: '',
    };
  },
};
