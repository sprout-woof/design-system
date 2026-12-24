import type { Meta, StoryObj } from '@storybook/react-vite';
import Demo from './demos/dialog';
import { open } from './open';
import { withTheme } from './theme';

const meta = {
  title: 'React/Dialog',
  decorators: [withTheme],
  parameters: { docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/radix/dialog' } } },
} satisfies Meta;
export default meta;

export const Example: StoryObj = { render: () => <Demo />, play: open };
