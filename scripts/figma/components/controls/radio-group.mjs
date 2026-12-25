import { label, one, OPTION, rootClass, text } from './shared.mjs';

export default {
  figmaName: 'RadioGroup/Default',
  events: ['onValueChange'],
  texts: { label: ['Legend'] },
  docs: {
    summary: '여러 항목 중 하나를 고르는 라디오 묶음입니다.',
    accepts: '`value`, `defaultValue`, `name`, `required`와 `<fieldset>`의 속성',
    notes: [
      '`Legend` 하나와 `RadioOption`을 한 개 이상 둡니다. 각 `RadioOption` 안에는 `Radio`와 `Label`을 넣습니다.',
      '항목의 글자는 서로 달라야 합니다.',
      '색과 크기는 정해진 스타일을 씁니다. Figma에서 바꿔도 반영되지 않습니다.',
    ],
    code: [
      '`options`에는 글자(`"카드"`)나 값과 글자(`{ value: "card", label: "카드" }`)를 넣습니다.',
      '폼으로 제출하려면 `name`을 넘깁니다.',
    ],
  },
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
