import type { Preview } from '@storybook/react-vite';
import { Description, Markdown, Stories, Title, useOf } from '@storybook/addon-docs/blocks';
import { Layers, type Layer } from './guide/blocks';
import './sample-preview.css';

// Lets people press a part of a React component to change it.
void import('./react-library/picker');

/** Many Figma names end with Default, so their pages show the whole name. */
function Name() {
  const { preparedMeta: { title, parameters } } = useOf('meta', ['meta']);
  return parameters.guide ? <Title>{title.split('/').slice(2).join('/')}</Title> : <Title />;
}

/** What the Figma converter wrote about a component. */
function Guide() {
  const meta = useOf('meta', ['meta']);
  const guide: { layers: Layer[]; designer: string[]; developer: string[] } | undefined = meta.preparedMeta.parameters.guide;
  if (!guide) return null;
  return (
    <>
      <Markdown>## Figma에서 만드는 법</Markdown>
      <Layers items={guide.layers} />
      <Markdown>{guide.designer.join('\n')}</Markdown>
      <Markdown>## 개발자용</Markdown>
      <details className="guide-developer">
        <summary>코드에서 쓰는 법 펼치기</summary>
        <Markdown>{guide.developer.join('\n')}</Markdown>
      </details>
    </>
  );
}

const preview: Preview = {
  tags: ['autodocs'],
  decorators: [(Story) => <div className="sample-boundary"><Story /></div>],
  parameters: {
    controls: { expanded: true },
    docs: {
      // The menu next to a page, to go straight to one part.
      toc: { title: '이 페이지에서', headingSelector: 'h2, h3:not(.guide-developer *)' },
      page: () => (
        <>
          <Name />
          <Description />
          <Stories title="미리보기" />
          <Guide />
        </>
      ),
    },
  },
};

export default preview;
