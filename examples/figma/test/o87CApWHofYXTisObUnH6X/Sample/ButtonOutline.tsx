import type { ComponentProps } from 'react';
import './ButtonOutline.css';

export type ButtonOutlineProps = ComponentProps<'button'>;

/** Generated from Figma node 13:2. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=13-2. */
export function ButtonOutline({ className, children = "버튼 라벨", ...props }: ButtonOutlineProps) {
  return (
    <button type="button" {...props} className={"figma-test__sample__button-outline" + (className ? ' ' + className : '')}><span className="figma-test__sample__button-outline-1">{children}</span></button>
  );
}
