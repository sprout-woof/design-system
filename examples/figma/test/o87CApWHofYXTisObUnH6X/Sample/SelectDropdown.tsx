import { useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type KeyboardEvent, type ReactNode } from 'react';
import './SelectDropdown.css';

/** An option's text, or its submitted value and text when they differ. */
type Option = string | { value: string; label: string };
const toItem = (option: Option) => typeof option === 'string' ? { value: option, label: option } : option;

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

/** Select-only combobox: Trigger and Options are a required Figma pair. Pass value to control it, and name to submit it in a form. Generated from Figma node 32:15. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=32-15. */
export function SelectDropdown({ label = "크기", placeholder = "크기를 선택하세요", options = ["작게","보통","크게"], value, defaultValue, onValueChange, name, disabled = false, className, style, onBlur, ...props }: SelectDropdownProps) {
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
  return <div {...props} ref={root} className={"figma-test__sample__select-dropdown" + (className ? ' ' + className : '')} style={style} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); onBlur?.(event); }}>
    <span id={id + '-label'} className="figma-test__sample__select-dropdown-label">{label}</span>
    <button type="button" role="combobox" disabled={disabled} aria-labelledby={id + '-label'} aria-expanded={open} aria-controls={id + '-options'} aria-activedescendant={open && items.length ? id + '-option-' + active : undefined} className="figma-test__sample__select-dropdown-trigger" onClick={() => { setActive(selected < 0 ? 0 : selected); setOpen(!open); }} onKeyDown={keyDown}>
      <span>{selected < 0 ? placeholder : items[selected].label}</span><span aria-hidden="true">⌄</span>
    </button>
    {name && selected >= 0 && <input type="hidden" name={name} value={items[selected].value} disabled={disabled} />}
    {open && <div id={id + '-options'} role="listbox" aria-labelledby={id + '-label'} className="figma-test__sample__select-dropdown-options">{items.map((item, index) => <div key={item.value} id={id + '-option-' + index} role="option" aria-selected={selected === index} className={active === index ? 'active' : ''} onMouseEnter={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}>{item.label}</div>)}</div>}
  </div>;
}
