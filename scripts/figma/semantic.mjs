function one(parent, name) {
  const matches = (parent.children ?? []).filter((child) => child.name === name);
  if (matches.length !== 1) throw new Error(`${parent.name} (${parent.id}): expected exactly one ${name}`);
  return matches[0];
}

function label(node) {
  if (node.type !== 'TEXT' || !node.characters?.trim()) throw new Error(`${node.name} (${node.id}): text is required`);
  return node.characters.trim();
}

function source(node, fileKey) {
  return fileKey ? ` Source: https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}.` : '';
}

export function convertSemantic(node, fileKey) {
  if (node.name === 'Select/Dropdown') {
    const title = label(one(node, 'Label'));
    const trigger = one(node, 'Trigger');
    const placeholder = label(one(trigger, 'SelectedValue'));
    one(trigger, 'Chevron');
    const options = one(node, 'Options');
    const items = options.children ?? [];
    if (!items.length || items.some((item) => item.name !== 'Option')) throw new Error(`${node.name} (${node.id}): Options must contain Option items`);
    const values = items.map((item) => label(one(item, 'Label')));
    if (new Set(values).size !== values.length) throw new Error(`${node.name} (${node.id}): Option labels must be unique`);
    const tsx = `import { useEffect, useId, useRef, useState } from 'react';\nimport './SelectDropdown.css';\n\n/** Select-only combobox: Trigger and Options are a required Figma pair. Generated from Figma node ${node.id}.${source(node, fileKey)} */\nexport function SelectDropdown() {\n  const options = ${JSON.stringify(values)};\n  const [open, setOpen] = useState(false);\n  const [selected, setSelected] = useState(-1);\n  const [active, setActive] = useState(0);\n  const id = useId();\n  const root = useRef<HTMLDivElement>(null);\n  useEffect(() => {\n    if (!open) return;\n    function dismiss(event: PointerEvent) {\n      if (!root.current?.contains(event.target as Node)) setOpen(false);\n    }\n    document.addEventListener('pointerdown', dismiss);\n    return () => document.removeEventListener('pointerdown', dismiss);\n  }, [open]);\n  function keyDown(event: React.KeyboardEvent<HTMLButtonElement>) {\n    if (event.key === 'Escape') { setOpen(false); return; }\n    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {\n      event.preventDefault();\n      const base = open ? active : selected;\n      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : event.key === 'ArrowDown' ? (base + 1) % options.length : (base < 0 ? options.length - 1 : (base - 1 + options.length) % options.length);\n      setActive(next); setOpen(true); return;\n    }\n    if ((event.key === 'Enter' || event.key === ' ') && open) { event.preventDefault(); setSelected(active); setOpen(false); }\n  }\n  return <div ref={root} className="figma-select-dropdown" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>\n    <span id={id + '-label'} className="figma-select-dropdown-label">{${JSON.stringify(title)}}</span>\n    <button type="button" role="combobox" aria-labelledby={id + '-label'} aria-expanded={open} aria-controls={id + '-options'} aria-activedescendant={open ? id + '-option-' + active : undefined} className="figma-select-dropdown-trigger" onClick={() => { setActive(selected < 0 ? 0 : selected); setOpen(!open); }} onKeyDown={keyDown}>\n      <span>{selected < 0 ? ${JSON.stringify(placeholder)} : options[selected]}</span><span aria-hidden="true">⌄</span>\n    </button>\n    {open && <div id={id + '-options'} role="listbox" aria-labelledby={id + '-label'} className="figma-select-dropdown-options">{options.map((option, index) => <div key={option} id={id + '-option-' + index} role="option" aria-selected={selected === index} className={active === index ? 'active' : ''} onMouseEnter={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => { setSelected(index); setOpen(false); }}>{option}</div>)}</div>}\n  </div>;\n}\n`;
    const css = `@import './tokens.css';\n.figma-select-dropdown { position: relative; width: 260px; font: 14px Inter, sans-serif; color: #1f2937; }\n.figma-select-dropdown-label { display: block; margin-bottom: 8px; font-weight: 500; }\n.figma-select-dropdown-trigger { width: 100%; height: 42px; display: flex; align-items: center; justify-content: space-between; padding: 0 12px; border: 1px solid #9ca3af; border-radius: 8px; background: white; color: inherit; font: inherit; cursor: pointer; }\n.figma-select-dropdown-options { position: absolute; z-index: 1; top: 74px; width: 100%; border: 1px solid #9ca3af; border-radius: 8px; background: white; overflow: hidden; }\n.figma-select-dropdown-options [role=option] { height: 40px; display: flex; align-items: center; padding: 0 12px; cursor: pointer; }\n.figma-select-dropdown-options .active { background: #eef2ff; }\n.figma-select-dropdown-trigger:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }\n`;
    return { name: 'SelectDropdown', tsx, css };
  }
  if (node.name === 'RadioGroup/Default') {
    const title = label(one(node, 'Legend'));
    const items = (node.children ?? []).filter((child) => child.name === 'RadioOption');
    if (!items.length || items.length !== (node.children ?? []).length - 1) throw new Error(`${node.name} (${node.id}): RadioOption items are required`);
    const values = items.map((item) => { one(item, 'Radio'); return label(one(item, 'Label')); });
    if (new Set(values).size !== values.length) throw new Error(`${node.name} (${node.id}): RadioOption labels must be unique`);
    const tsx = `import { useId } from 'react';\nimport './RadioGroupDefault.css';\n\n/** Native radio group: every RadioOption requires Radio and Label. Generated from Figma node ${node.id}.${source(node, fileKey)} */\nexport function RadioGroupDefault() {\n  const name = useId();\n  return <fieldset className="figma-radio-group"><legend>{${JSON.stringify(title)}}</legend>${values.map((value, index) => `<label><input type="radio" name={name} value=${JSON.stringify(String(index))} />{${JSON.stringify(value)}}</label>`).join('')}</fieldset>;\n}\n`;
    const css = `@import './tokens.css';\n.figma-radio-group { width: 260px; margin: 0; padding: 0; border: 0; font: 14px Inter, sans-serif; color: #1f2937; }\n.figma-radio-group legend { margin-bottom: 9px; font-weight: 500; }\n.figma-radio-group label { height: 38px; display: flex; align-items: center; gap: 10px; cursor: pointer; }\n.figma-radio-group input { width: 18px; height: 18px; margin: 0; accent-color: #2563eb; }\n.figma-radio-group input:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }\n`;
    return { name: 'RadioGroupDefault', tsx, css };
  }
  return null;
}
