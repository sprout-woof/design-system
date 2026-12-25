import type { Preview } from '@storybook/react-vite';
import { Description, Markdown, Stories, Title, useOf } from '@storybook/addon-docs/blocks';
import './sample-preview.css';

// Lets people press a part of a React component to change it.
void import('./react-library/picker');

/** Many Figma names end with Default, so their pages show the whole name. */
function Name() {
  const { preparedMeta: { title, parameters } } = useOf('meta', ['meta']);
  return parameters.guide ? <Title>{title.split('/').slice(2).join('/')}</Title> : <Title />;
}

/** What the Figma converter wrote about a component: its layers, props, and events. */
function Guide() {
  const meta = useOf('meta', ['meta']);
  const lines: string[] | undefined = meta.preparedMeta.parameters.guide;
  return lines ? <Markdown>{lines.join('\n')}</Markdown> : null;
}

const preview: Preview = {
  tags: ['autodocs'],
  decorators: [(Story) => <div className="sample-boundary"><Story /></div>],
  parameters: {
    controls: { expanded: true },
    docs: {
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
