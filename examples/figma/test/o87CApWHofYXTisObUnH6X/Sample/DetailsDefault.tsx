import type { ComponentProps, ReactNode } from 'react';
import './DetailsDefault.css';

export type DetailsDefaultProps = ComponentProps<'details'> & { summary?: ReactNode };

/** Native details disclosure. Generated from Figma node 17:13. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-13. */
export function DetailsDefault({ summary = "배송 안내", children = "주문 내역에서 배송 상태를 확인할 수 있습니다.", className, style, ...props }: DetailsDefaultProps) {
  return <details {...props} className={"figma-test__sample__details" + (className ? ' ' + className : '')} style={style}><summary>{summary}</summary><div>{children}</div></details>;
}
