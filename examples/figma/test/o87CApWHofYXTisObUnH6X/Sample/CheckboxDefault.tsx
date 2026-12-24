import type { ComponentProps, ReactNode } from 'react';
import './CheckboxDefault.css';

export type CheckboxDefaultProps = Omit<ComponentProps<'input'>, 'type'> & { label?: ReactNode };

/** Native checkbox. className and style apply to the outer label; other props go to the input. Generated from Figma node 17:6. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-6. */
export function CheckboxDefault({ label = "소식 받기", className, style, ...props }: CheckboxDefaultProps) {
  return <label className={"figma-test__sample__checkbox" + (className ? ' ' + className : '')} style={style}><input {...props} type="checkbox" />{label}</label>;
}
