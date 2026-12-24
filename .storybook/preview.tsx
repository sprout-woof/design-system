import type { Preview } from '@storybook/react-vite';
import { Description, Stories, Title } from '@storybook/addon-docs/blocks';
import './sample-preview.css';

const preview: Preview = {
  tags: ['autodocs'],
  decorators: [(Story, { parameters }) => parameters.boundary === false ? <Story /> : <div className="sample-boundary"><Story /></div>],
  parameters: {
    controls: { expanded: true },
    docs: {
      page: () => (
        <>
          <Title />
          <Description />
          <Stories />
        </>
      ),
    },
  },
};

export default preview;
