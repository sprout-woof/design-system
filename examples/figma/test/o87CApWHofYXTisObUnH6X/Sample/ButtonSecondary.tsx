import type { ComponentProps } from 'react';
import './ButtonSecondary.css';

export type ButtonSecondaryProps = ComponentProps<'button'>;

/** Generated from Figma node 13:2. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=13-2. */
export function ButtonSecondary({ className, children = "Secondary", ...props }: ButtonSecondaryProps) {
  return (
    <button type="button" {...props} className={"figma-test__sample__button-secondary" + (className ? ' ' + className : '')}><span className="figma-test__sample__button-secondary-1">{children}</span></button>
  );
}
