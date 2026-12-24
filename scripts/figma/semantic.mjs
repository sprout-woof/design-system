function one(parent, name) {
  const matches = (parent.children ?? []).filter((child) => child.name === name);
  if (matches.length !== 1) throw new Error(`${parent.name} (${parent.id}): expected exactly one ${name}`);
  return matches[0];
}

function label(node) {
  if (node.type !== 'TEXT' || !node.characters?.trim()) throw new Error(`${node.name} (${node.id}): text is required`);
  return node.characters.trim();
}

function children(parent, names) {
  const actual = (parent.children ?? []).map((child) => child.name).sort();
  if (JSON.stringify(actual) !== JSON.stringify([...names].sort())) {
    throw new Error(`${parent.name} (${parent.id}): expected ${names.join(', ')} layers`);
  }
}

function optionLabels(node, items, read) {
  const values = items.map(read);
  if (new Set(values).size !== values.length) throw new Error(`${node.name} (${node.id}): Option labels must be unique`);
  return values;
}

const width = (node) => `${Number(node.absoluteBoundingBox?.width ?? 260)}px`;
const text = JSON.stringify;
const rootClass = (name) => `className={"${name}" + (className ? ' ' + className : '')} style={style}`;
const OPTION = `/** An option's text, or its submitted value and text when they differ. */
type Option = string | { value: string; label: string };
const toItem = (option: Option) => typeof option === 'string' ? { value: option, label: option } : option;
`;

/**
 * Controls whose layers have a fixed meaning. Each returns its props with the Figma texts as defaults, its code,
 * and the root style that Figma decides (style) apart from the fixed CSS.
 */
const controls = {
  'TextInput/Default'(node) {
    children(node, ['Label', 'Field']);
    const field = one(node, 'Field');
    children(field, ['Placeholder']);
    const props = { label: label(one(node, 'Label')), placeholder: label(one(field, 'Placeholder')) };
    return {
      name: 'TextInputDefault',
      about: 'Native text input. className and style apply to the outer label; other props go to the input.',
      props,
      style: [`width: ${width(node)};`],
      imports: "import type { ComponentProps, ReactNode } from 'react';",
      types: "export type TextInputDefaultProps = ComponentProps<'input'> & { label?: ReactNode };\n",
      code: `export function TextInputDefault({ label = ${text(props.label)}, placeholder = ${text(props.placeholder)}, className, style, ...props }: TextInputDefaultProps) {
  return <label ${rootClass('figma-text-input')}><span>{label}</span><input type="text" {...props} placeholder={placeholder} /></label>;
}
`,
      css: (style) => `.figma-text-input { display: grid; gap: 8px; ${style} font: 500 14px/1.4 Inter, sans-serif; color: #1f2937; }
.figma-text-input input { box-sizing: border-box; width: 100%; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 8px; background: white; color: #111827; font: inherit; }
.figma-text-input input:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`,
    };
  },
  'Checkbox/Default'(node) {
    children(node, ['Box', 'Label']);
    one(node, 'Box');
    const props = { label: label(one(node, 'Label')) };
    return {
      name: 'CheckboxDefault',
      about: 'Native checkbox. className and style apply to the outer label; other props go to the input.',
      props,
      style: [],
      imports: "import type { ComponentProps, ReactNode } from 'react';",
      types: "export type CheckboxDefaultProps = Omit<ComponentProps<'input'>, 'type'> & { label?: ReactNode };\n",
      code: `export function CheckboxDefault({ label = ${text(props.label)}, className, style, ...props }: CheckboxDefaultProps) {
  return <label ${rootClass('figma-checkbox')}><input {...props} type="checkbox" />{label}</label>;
}
`,
      css: () => `.figma-checkbox { display: inline-flex; align-items: center; gap: 8px; font: 500 14px/1.4 Inter, sans-serif; color: #1f2937; cursor: pointer; }
.figma-checkbox input { width: 18px; height: 18px; margin: 0; accent-color: #2563eb; }
.figma-checkbox input:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`,
    };
  },
  'Select/Native'(node) {
    children(node, ['Label', 'Field', 'Options']);
    const field = one(node, 'Field');
    children(field, ['Placeholder']);
    const items = one(node, 'Options').children ?? [];
    if (!items.length || items.some((item) => item.name !== 'Option')) throw new Error(`${node.name} (${node.id}): Options must contain Option text layers`);
    const props = { label: label(one(node, 'Label')), placeholder: label(one(field, 'Placeholder')), options: optionLabels(node, items, label) };
    return {
      name: 'SelectNative',
      about: 'Native select. className and style apply to the outer label; other props go to the select.',
      props,
      style: [`width: ${width(node)};`],
      imports: "import type { ComponentProps, ReactNode } from 'react';",
      types: `${OPTION}
export type SelectNativeProps = Omit<ComponentProps<'select'>, 'children' | 'multiple'> & { label?: ReactNode; placeholder?: string; options?: readonly Option[] };
`,
      code: `export function SelectNative({ label = ${text(props.label)}, placeholder = ${text(props.placeholder)}, options = ${text(props.options)}, value, defaultValue = '', className, style, ...props }: SelectNativeProps) {
  return <label ${rootClass('figma-select-native')}><span>{label}</span><select {...props} {...(value === undefined ? { defaultValue } : { value })}><option value="" disabled>{placeholder}</option>{options.map(toItem).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>;
}
`,
      css: (style) => `.figma-select-native { display: grid; gap: 8px; ${style} font: 500 14px/1.4 Inter, sans-serif; color: #1f2937; }
.figma-select-native select { box-sizing: border-box; width: 100%; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 8px; background: white; color: #111827; font: inherit; }
.figma-select-native select:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`,
    };
  },
  'Details/Default'(node) {
    children(node, ['Summary', 'Content']);
    const props = { summary: label(one(node, 'Summary')), children: label(one(node, 'Content')) };
    return {
      name: 'DetailsDefault',
      about: 'Native details disclosure.',
      props,
      style: [`width: ${width(node)};`],
      imports: "import type { ComponentProps, ReactNode } from 'react';",
      types: "export type DetailsDefaultProps = ComponentProps<'details'> & { summary?: ReactNode };\n",
      code: `export function DetailsDefault({ summary = ${text(props.summary)}, children = ${text(props.children)}, className, style, ...props }: DetailsDefaultProps) {
  return <details {...props} ${rootClass('figma-details')}><summary>{summary}</summary><div>{children}</div></details>;
}
`,
      css: (style) => `.figma-details { box-sizing: border-box; ${style} padding: 12px 16px; border: 1px solid #94a3b8; border-radius: 8px; font: 500 14px/1.4 Inter, sans-serif; color: #1f2937; }
.figma-details summary { cursor: pointer; }
.figma-details summary + div { margin: 12px 0 0; font-weight: 400; }
.figma-details summary:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`,
    };
  },
  'Select/Dropdown'(node) {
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
  'RadioGroup/Default'(node) {
    const legend = label(one(node, 'Legend'));
    const items = (node.children ?? []).filter((child) => child.name === 'RadioOption');
    if (!items.length || items.length !== (node.children ?? []).length - 1) throw new Error(`${node.name} (${node.id}): RadioOption items are required`);
    const values = items.map((item) => { one(item, 'Radio'); return label(one(item, 'Label')); });
    if (new Set(values).size !== values.length) throw new Error(`${node.name} (${node.id}): RadioOption labels must be unique`);
    const props = { label: legend, options: values };
    return {
      name: 'RadioGroupDefault',
      about: 'Native radio group: every RadioOption requires Radio and Label. Pass value to control it.',
      props,
      style: [],
      imports: "import { useId, type ComponentProps, type ReactNode } from 'react';",
      types: `${OPTION}
export type RadioGroupDefaultProps = Omit<ComponentProps<'fieldset'>, 'children' | 'defaultValue'> & {
  label?: ReactNode;
  options?: readonly Option[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
};
`,
      code: `export function RadioGroupDefault({ label = ${text(props.label)}, options = ${text(props.options)}, value, defaultValue, onValueChange, name, required, className, style, ...props }: RadioGroupDefaultProps) {
  const id = useId();
  return <fieldset {...props} ${rootClass('figma-radio-group')}><legend>{label}</legend>{options.map(toItem).map((item) => <label key={item.value}><input type="radio" name={name ?? id} value={item.value} required={required} {...(value === undefined ? { defaultChecked: item.value === defaultValue } : { checked: item.value === value })} onChange={() => onValueChange?.(item.value)} />{item.label}</label>)}</fieldset>;
}
`,
      css: () => `.figma-radio-group { width: 260px; margin: 0; padding: 0; border: 0; font: 14px Inter, sans-serif; color: #1f2937; }
.figma-radio-group legend { margin-bottom: 9px; font-weight: 500; }
.figma-radio-group label { height: 38px; display: flex; align-items: center; gap: 10px; cursor: pointer; }
.figma-radio-group input { width: 18px; height: 18px; margin: 0; accent-color: #2563eb; }
.figma-radio-group input:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`,
    };
  },
};

export const isControl = (name) => Object.hasOwn(controls, name);

export function convertSemantic(node, fileKey) {
  if (!isControl(node.name)) return null;
  const { name, about, props, style, imports, types, code, css } = controls[node.name](node);
  const source = fileKey ? ` Source: https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}.` : '';
  return {
    name,
    tsx: `${imports}\nimport './${name}.css';\n\n${types}\n/** ${about} Generated from Figma node ${node.id}.${source} */\n${code}`,
    css: `@import './tokens.css';\n${css(style.join(' '))}`,
    props,
    style,
    fixed: name,
  };
}
