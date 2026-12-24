import { useEffect, useId, useRef, useState } from 'react';
import './SelectDropdown.css';

/** Select-only combobox: Trigger and Options are a required Figma pair. Generated from Figma node 32:15. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=32-15. */
export function SelectDropdown() {
  const options = ["작게","보통","크게"];
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [active, setActive] = useState(0);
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
  function keyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape') { setOpen(false); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const base = open ? active : selected;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : event.key === 'ArrowDown' ? (base + 1) % options.length : (base < 0 ? options.length - 1 : (base - 1 + options.length) % options.length);
      setActive(next); setOpen(true); return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && open) { event.preventDefault(); setSelected(active); setOpen(false); }
  }
  return <div ref={root} className="figma-test__sample__select-dropdown" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <span id={id + '-label'} className="figma-test__sample__select-dropdown-label">{"크기"}</span>
    <button type="button" role="combobox" aria-labelledby={id + '-label'} aria-expanded={open} aria-controls={id + '-options'} aria-activedescendant={open ? id + '-option-' + active : undefined} className="figma-test__sample__select-dropdown-trigger" onClick={() => { setActive(selected < 0 ? 0 : selected); setOpen(!open); }} onKeyDown={keyDown}>
      <span>{selected < 0 ? "크기를 선택하세요" : options[selected]}</span><span aria-hidden="true">⌄</span>
    </button>
    {open && <div id={id + '-options'} role="listbox" aria-labelledby={id + '-label'} className="figma-test__sample__select-dropdown-options">{options.map((option, index) => <div key={option} id={id + '-option-' + index} role="option" aria-selected={selected === index} className={active === index ? 'active' : ''} onMouseEnter={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => { setSelected(index); setOpen(false); }}>{option}</div>)}</div>}
  </div>;
}
