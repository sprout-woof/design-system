import { styleFor } from '../../render/styles.mjs';
import { children, label, one, rootClass, text } from './shared.mjs';

const propertyOf = (line) => line.slice(0, line.indexOf(':'));
const valueOf = (lines, property) => lines.find((line) => propertyOf(line) === property);
// What a placeholder shares with the text that replaces it. Its color does not carry over.
const TYPED = /^(?:font|line-height|letter-spacing|text-transform|text-decoration|text-align)/;
// An <input> lays out its own text.
const LAYOUT = /^(?:display|flex-direction|flex-wrap|justify-content|align-items|gap|row-gap|overflow):/;
// Screen readers still read a label that is hidden in Figma.
const HIDDEN = ['position: absolute;', 'width: 1px;', 'height: 1px;', 'overflow: hidden;', 'clip-path: inset(50%);', 'white-space: nowrap;'];

function layerStyles(node, variables) {
  const [title, field] = [one(node, 'Label'), one(node, 'Field')];
  const placeholder = one(field, 'Placeholder');
  const titleStyle = styleFor(title, node, false, variables);
  const hint = styleFor(placeholder, field, false, variables);
  const hidden = new Set(HIDDEN.map(propertyOf));
  const indent = Number((placeholder.absoluteBoundingBox.x - field.absoluteBoundingBox.x).toFixed(2));
  const color = valueOf(titleStyle, 'color');
  return {
    // The height follows the label and the field, unless they have fixed places.
    style: styleFor(node, node, true, variables).filter((line) => !(node.layoutMode && node.layoutMode !== 'NONE' && line.startsWith('height:'))),
    parts: {
      labelStyle: title.visible === false ? [...titleStyle.filter((line) => !hidden.has(propertyOf(line))), ...HIDDEN] : titleStyle,
      fieldStyle: [
        ...styleFor(field, node, false, variables).filter((line) => !LAYOUT.test(line)),
        // Without Auto Layout the distance to the text is not a padding in Figma.
        ...(field.layoutMode && field.layoutMode !== 'NONE' || indent <= 0 ? [] : [`padding-left: ${indent}px;`, `padding-right: ${indent}px;`]),
        ...hint.filter((line) => TYPED.test(line)),
        // Figma draws only the placeholder, so typed text gets the color of the label.
        ...(color ? [color] : []),
      ],
    },
    hint: [valueOf(hint, 'color'), valueOf(hint, 'opacity') ?? 'opacity: 1;'].filter(Boolean).join(' '),
  };
}

export default {
  figmaName: 'TextInput/Default',
  events: ['onChange'],
  texts: { label: ['Label'], placeholder: ['Field', 'Placeholder'] },
  drawn: true,
  convert(node, variables) {
    children(node, ['Label', 'Field']);
    const field = one(node, 'Field');
    children(field, ['Placeholder']);
    const props = { label: label(one(node, 'Label')), placeholder: label(one(field, 'Placeholder')) };
    const { style, parts, hint } = layerStyles(node, variables);
    return {
      name: 'TextInputDefault',
      about: 'Native text input. className and style apply to the outer label, labelStyle and fieldStyle to its text and input; other props go to the input.',
      props,
      style,
      parts,
      fixed: hint,
      imports: "import type { ComponentProps, CSSProperties, ReactNode } from 'react';",
      types: "export type TextInputDefaultProps = ComponentProps<'input'> & { label?: ReactNode; labelStyle?: CSSProperties; fieldStyle?: CSSProperties };\n",
      code: `export function TextInputDefault({ label = ${text(props.label)}, placeholder = ${text(props.placeholder)}, labelStyle, fieldStyle, className, style, ...props }: TextInputDefaultProps) {
  return <label ${rootClass('figma-text-input')}><span style={labelStyle}>{label}</span><input type="text" {...props} placeholder={placeholder} style={fieldStyle} /></label>;
}
`,
      css: (declarations) => `.figma-text-input { ${declarations} }
.figma-text-input > span { ${parts.labelStyle.join(' ')} }
.figma-text-input input { margin: 0; padding: 0; border: 0; background-color: transparent; ${parts.fieldStyle.join(' ')} }
.figma-text-input input::placeholder { ${hint} }
.figma-text-input input:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`,
    };
  },
  /** What the generated story does to check it. */
  play(node) {
    return `    const input = within(canvasElement).getByRole('textbox');\n    await userEvent.type(input, 'Sprout');\n    await expect(input).toHaveValue('Sprout');\n    await userEvent.clear(input);\n    input.blur();`;
  },
};
