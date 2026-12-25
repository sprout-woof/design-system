import { children, label, one, rootClass, text } from './shared.mjs';

export default {
  figmaName: 'Checkbox/Default',
  events: ['onChange'],
  texts: { label: ['Label'] },
  docs: {
    summary: '켜고 끄는 체크박스입니다.',
    accepts: '`<input>`의 모든 속성. 예: `checked`, `defaultChecked`, `name`',
    notes: [
      '레이어는 `Box`와 `Label`만 둡니다.',
      '색과 크기는 정해진 스타일을 씁니다. Figma에서 바꿔도 반영되지 않습니다.',
    ],
  },
  convert(node) {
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
  /** What the generated story does to check it. */
  play(node) {
    return `    const checkbox = within(canvasElement).getByRole('checkbox');\n    await userEvent.click(checkbox);\n    await expect(checkbox).toBeChecked();\n    await userEvent.click(checkbox);\n    checkbox.blur();`;
  },
};
