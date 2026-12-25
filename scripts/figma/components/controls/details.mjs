import { children, label, one, rootClass, text, width } from './shared.mjs';

export default {
  figmaName: 'Details/Default',
  events: [],
  texts: { summary: ['Summary'], children: ['Content'] },
  docs: {
    summary: '누르면 펼쳐지는 설명입니다.',
    accepts: '`<details>`의 모든 속성. 예: `open`',
    notes: [
      '레이어는 `Summary`와 `Content`만 둡니다.',
      '너비는 Figma를 따르고, 색과 글꼴은 정해진 스타일을 씁니다.',
    ],
    code: [
      '`summary`는 항상 보이는 제목, `children`은 펼쳤을 때 보이는 내용입니다.',
    ],
  },
  convert(node) {
    children(node, ['Summary', 'Content']);
    const props = { summary: label(one(node, 'Summary')), children: label(one(node, 'Content')) };
    return {
      name: 'DetailsDefault',
      about: 'Native details disclosure.',
      props,
      style: [`width: ${width(node)};`],
      imports: "import type { ComponentProps, ReactNode } from 'react';",
      types: "export type DetailsDefaultProps = ComponentProps<'details'> & { summary?: ReactNode };\n",
      code: `export function DetailsDefault({ summary = ${text(props.summary)}, children = ${text(props.children)}, className, style, ...props }: DetailsDefaultProps) {
  return <details {...props} ${rootClass('figma-details')}><summary>{summary}</summary><div>{children}</div></details>;
}
`,
      css: (style) => `.figma-details { box-sizing: border-box; ${style} padding: 12px 16px; border: 1px solid #94a3b8; border-radius: 8px; font: 500 14px/1.4 Inter, sans-serif; color: #1f2937; }
.figma-details summary { cursor: pointer; }
.figma-details summary + div { margin: 12px 0 0; font-weight: 400; }
.figma-details summary:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`,
    };
  },
  /** What the generated story does to check it. */
  play(node) {
    return `    const details = canvasElement.querySelector('details');\n    const summary = within(canvasElement).getByText(${JSON.stringify(node.children?.find((child) => child.name === 'Summary')?.characters?.trim() ?? '')});\n    await userEvent.click(summary);\n    await expect(details).toHaveAttribute('open');\n    await userEvent.click(summary);\n    summary.blur();`;
  },
};
