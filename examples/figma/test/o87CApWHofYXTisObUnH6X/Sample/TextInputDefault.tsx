import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import './TextInputDefault.css';

export type TextInputDefaultProps = ComponentProps<'input'> & { label?: ReactNode; labelStyle?: CSSProperties; fieldStyle?: CSSProperties };

/** Native text input. className and style apply to the outer label, labelStyle and fieldStyle to its text and input; other props go to the input. Generated from Figma node 17:2. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-2. */
export function TextInputDefault({ label = "이름", placeholder = "이름을 입력하세요", labelStyle, fieldStyle, className, style, ...props }: TextInputDefaultProps) {
  return <label className={"figma-test__sample__text-input" + (className ? ' ' + className : '')} style={style}><span style={labelStyle}>{label}</span><input type="text" {...props} placeholder={placeholder} style={fieldStyle} /></label>;
}
