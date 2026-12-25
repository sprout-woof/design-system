import { label, one, OPTION, rootClass, text } from './shared.mjs';

export default {
  figmaName: 'RadioGroup/Default',
  events: ['onValueChange'],
  texts: { label: ['Legend'] },
  convert(node) {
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
  /** What the generated story does to check it. */
  play(node) {
    return [
      "    const radios = within(within(canvasElement).getByRole('group')).getAllByRole('radio') as HTMLInputElement[];",
      '    for (const radio of radios) {',
      '      await userEvent.click(radio);',
      '      await expect(radios.filter((item) => item.checked)).toEqual([radio]);',
      '    }',
      '    radios.forEach((radio) => { radio.checked = false; radio.blur(); });',
    ].join('\n');
  },
};
