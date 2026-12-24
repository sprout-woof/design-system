import type { ComponentProps, ReactNode } from 'react';
import './TextInputDefault.css';

export type TextInputDefaultProps = ComponentProps<'input'> & { label?: ReactNode };

/** Native text input. className and style apply to the outer label; other props go to the input. Generated from Figma node 17:2. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-2. */
export function TextInputDefault({ label = "이름", placeholder = "이름을 입력하세요", className, style, ...props }: TextInputDefaultProps) {
  return <label className={"figma-test__sample__text-input" + (className ? ' ' + className : '')} style={style}><span>{label}</span><input type="text" {...props} placeholder={placeholder} /></label>;
}
