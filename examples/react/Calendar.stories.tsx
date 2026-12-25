import type { Meta, StoryObj } from '@storybook/react-vite';
import Demo from './demos/calendar';
import { withTheme } from './theme';

const meta = {
  title: 'React/Calendar',
  decorators: [withTheme],
} satisfies Meta;
export default meta;

export const Example: StoryObj = { render: () => <Demo /> };
