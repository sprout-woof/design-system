import { label, one, OPTION, optionLabels, rootClass, text } from './shared.mjs';

export default {
  figmaName: 'Select/Dropdown',
  events: ['onValueChange'],
  texts: { label: ['Label'], placeholder: ['Trigger', 'SelectedValue'] },
  docs: {
    summary: '펼친 목록까지 직접 그리는 선택 상자입니다. 어느 기기에서나 같은 모양으로 보입니다.',
    accepts: '`value`, `defaultValue`, `name`, `disabled`와 `<div>`의 속성',
    notes: [
      '레이어는 `Label`, `Trigger`, `Options`를 둡니다. `Trigger` 안에는 `SelectedValue`와 `Chevron`, 각 `Option` 안에는 `Label`을 넣습니다.',
      '선택지의 글자는 서로 달라야 합니다.',
      '방향키, Home·End, Enter, Esc로도 고를 수 있습니다.',
      '색과 크기는 정해진 스타일을 씁니다. Figma에서 바꿔도 반영되지 않습니다.',
    ],
    code: [
      '`options`에는 글자(`"카드"`)나 값과 글자(`{ value: "card", label: "카드" }`)를 넣습니다.',
    ],
  },
  convert(node) {
    const trigger = one(node, 'Trigger');
    one(trigger, 'Chevron');
    const items = one(node, 'Options').children ?? [];
    if (!items.length || items.some((item) => item.name !== 'Option')) throw new Error(`${node.name} (${node.id}): Options must contain Option items`);
    const props = {
      label: label(one(node, 'Label')),
      placeholder: label(one(trigger, 'SelectedValue')),
      options: optionLabels(node, items, (item) => label(one(item, 'Label'))),
    };
    return {
      name: 'SelectDropdown',
      about: 'Select-only combobox: Trigger and Options are a required Figma pair. Pass value to control it, and name to submit it in a form.',
      props,
      style: [],
      imports: "import { useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type KeyboardEvent, type ReactNode } from 'react';",
      types: `${OPTION}
export type SelectDropdownProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'defaultValue' | 'onChange'> & {
  label?: ReactNode;
  placeholder?: string;
  options?: readonly Option[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  disabled?: boolean;
};
`,
      code: `export function SelectDropdown({ label = ${text(props.label)}, placeholder = ${text(props.placeholder)}, options = ${text(props.options)}, value, defaultValue, onValueChange, name, disabled = false, className, style, onBlur, ...props }: SelectDropdownProps) {
  const items = options.map(toItem);
  const [open, setOpen] = useState(false);
  const [inner, setInner] = useState(defaultValue);
  const [active, setActive] = useState(0);
  const current = value === undefined ? inner : value;
  const selected = items.findIndex((item) => item.value === current);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);
  function choose(index: number) {
    const item = items[index];
    setOpen(false);
    if (!item || item.value === current) return;
    setInner(item.value);
    onValueChange?.(item.value);
  }
  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape') { setOpen(false); return; }
    if (items.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      const base = open ? active : selected;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : event.key === 'ArrowDown' ? (base + 1) % items.length : (base < 0 ? items.length - 1 : (base - 1 + items.length) % items.length);
      setActive(next); setOpen(true); return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && open) { event.preventDefault(); choose(active); }
  }
  return <div {...props} ref={root} ${rootClass('figma-select-dropdown')} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); onBlur?.(event); }}>
    <span id={id + '-label'} className="figma-select-dropdown-label">{label}</span>
    <button type="button" role="combobox" disabled={disabled} aria-labelledby={id + '-label'} aria-expanded={open} aria-controls={id + '-options'} aria-activedescendant={open && items.length ? id + '-option-' + active : undefined} className="figma-select-dropdown-trigger" onClick={() => { setActive(selected < 0 ? 0 : selected); setOpen(!open); }} onKeyDown={keyDown}>
      <span>{selected < 0 ? placeholder : items[selected].label}</span><span aria-hidden="true">⌄</span>
    </button>
    {name && selected >= 0 && <input type="hidden" name={name} value={items[selected].value} disabled={disabled} />}
    {open && <div id={id + '-options'} role="listbox" aria-labelledby={id + '-label'} className="figma-select-dropdown-options">{items.map((item, index) => <div key={item.value} id={id + '-option-' + index} role="option" aria-selected={selected === index} className={active === index ? 'active' : ''} onMouseEnter={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}>{item.label}</div>)}</div>}
  </div>;
}
`,
      css: () => `.figma-select-dropdown { position: relative; width: 260px; font: 14px Inter, sans-serif; color: #1f2937; }
.figma-select-dropdown-label { display: block; margin-bottom: 8px; font-weight: 500; }
.figma-select-dropdown-trigger { width: 100%; height: 42px; display: flex; align-items: center; justify-content: space-between; padding: 0 12px; border: 1px solid #9ca3af; border-radius: 8px; background: white; color: inherit; font: inherit; cursor: pointer; }
.figma-select-dropdown-options { position: absolute; z-index: 1; top: 74px; width: 100%; border: 1px solid #9ca3af; border-radius: 8px; background: white; overflow: hidden; }
.figma-select-dropdown-options [role=option] { height: 40px; display: flex; align-items: center; padding: 0 12px; cursor: pointer; }
.figma-select-dropdown-options .active { background: #eef2ff; }
.figma-select-dropdown-trigger:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`,
    };
  },
  /** What the generated story does to check it. */
  play(node) {
    const values = node.children.find((child) => child.name === 'Options').children
      .map((option) => option.children.find((child) => child.name === 'Label').characters.trim());
    const shows = (index) => `    await expect(trigger).toHaveTextContent(${JSON.stringify(values[index % values.length])});`;
    return [
      "    const trigger = within(canvasElement).getByRole('combobox');",
      '    trigger.focus();',
      "    await userEvent.keyboard('{ArrowDown}{Enter}');",
      shows(0),
      '    await userEvent.click(trigger);',
      "    await userEvent.keyboard('{ArrowDown}{Escape}{ArrowDown}{Enter}');",
      shows(1),
      '    await userEvent.click(trigger);',
      "    await expect(trigger).toHaveAttribute('aria-expanded', 'true');",
      '    await userEvent.click(canvasElement);',
      "    await expect(trigger).toHaveAttribute('aria-expanded', 'false');",
      '    await userEvent.click(trigger);',
      `    await userEvent.click(within(canvasElement).getByRole('option', { name: ${JSON.stringify(values[0])} }));`,
      shows(0),
      "    await expect(trigger).toHaveAttribute('aria-expanded', 'false');",
      '    trigger.blur();',
    ].join('\n');
  },
};
