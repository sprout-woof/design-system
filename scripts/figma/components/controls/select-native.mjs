import { children, label, one, OPTION, optionLabels, rootClass, text, width } from './shared.mjs';

export default {
  figmaName: 'Select/Native',
  events: ['onChange'],
  texts: { label: ['Label'], placeholder: ['Field', 'Placeholder'] },
  docs: {
    summary: '브라우저 기본 선택 상자입니다. 휴대폰에서는 운영체제의 선택 화면이 열립니다.',
    accepts: '`<select>`의 속성(`multiple` 제외). 예: `value`, `defaultValue`, `name`',
    notes: [
      '레이어는 `Label`, `Field`, `Options`를 두고 `Field` 안에 `Placeholder`를 넣습니다.',
      '`Options` 안의 `Option` 글자가 선택지입니다. 닫힌 모습으로 그리려면 `Options`를 숨겨 두면 됩니다.',
      '선택지의 글자는 서로 달라야 합니다.',
      '너비는 Figma를 따르고, 색과 글꼴은 정해진 스타일을 씁니다.',
    ],
    code: [
      '`options`에는 글자(`"카드"`)나 값과 글자(`{ value: "card", label: "카드" }`)를 넣습니다.',
    ],
  },
  convert(node) {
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
  /** What the generated story does to check it. */
  play(node) {
    const value = node.children?.find((child) => child.name === 'Options')?.children?.[0]?.characters?.trim();
    return value ? `    const select = within(canvasElement).getByRole('combobox') as HTMLSelectElement;\n    await userEvent.selectOptions(select, ${JSON.stringify(value)});\n    await expect(select).toHaveValue(${JSON.stringify(value)});\n    select.value = '';\n    select.blur();` : '';
  },
};
