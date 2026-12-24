import type { ComponentProps } from 'react';
import './ButtonPrimary.css';

export type ButtonPrimaryProps = ComponentProps<'button'>;

/** Generated from Figma node 2:5. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=2-5. */
export function ButtonPrimary({ className, children = "Button", ...props }: ButtonPrimaryProps) {
  return (
    <button type="button" {...props} className={"figma-test__sample__button-primary" + (className ? ' ' + className : '')}><span className="figma-test__sample__button-primary-1">{children}</span></button>
  );
}
