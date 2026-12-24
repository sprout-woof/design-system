import type { Meta, StoryObj } from '@storybook/react-vite';
import Demo from './demos/alert';
import { withTheme } from './theme';

const meta = {
  title: 'React/Alert',
  decorators: [withTheme],
  parameters: { docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/radix/alert' } } },
} satisfies Meta;
export default meta;

export const Example: StoryObj<typeof meta> = { render: () => <Demo /> };
