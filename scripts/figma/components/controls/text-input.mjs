import { children, label, one, rootClass, text, width } from './shared.mjs';

export default {
  figmaName: 'TextInput/Default',
  events: ['onChange'],
  texts: { label: ['Label'], placeholder: ['Field', 'Placeholder'] },
  convert(node) {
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
  /** What the generated story does to check it. */
  play(node) {
    return `    const input = within(canvasElement).getByRole('textbox');\n    await userEvent.type(input, 'Sprout');\n    await expect(input).toHaveValue('Sprout');\n    await userEvent.clear(input);\n    input.blur();`;
  },
};
