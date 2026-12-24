import type { Meta, StoryObj } from '@storybook/react-vite';
import Demo from './demos/sonner';
import { withTheme } from './theme';
import { Toaster } from './ui/sonner';

const meta = {
  title: 'React/Sonner',
  decorators: [withTheme],
  parameters: { docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/sonner' } } },
} satisfies Meta;
export default meta;

export const Example: StoryObj<typeof meta> = { render: () => <><Demo /><Toaster /></> };
