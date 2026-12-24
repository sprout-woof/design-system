import type { Preview } from '@storybook/react-vite';
import { Description, Stories, Title } from '@storybook/addon-docs/blocks';
import './sample-preview.css';

// Lets people press a part of a React component to change it.
void import('./react-library/picker');

const preview: Preview = {
  tags: ['autodocs'],
  decorators: [(Story) => <div className="sample-boundary"><Story /></div>],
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
