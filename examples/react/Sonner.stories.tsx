import type { Meta, StoryObj } from '@storybook/react-vite';
import { createPortal } from 'react-dom';
import Demo from './demos/sonner';
import { withTheme } from './theme';
import { Toaster } from './ui/sonner';

const meta = {
  title: 'React/Sonner',
  decorators: [withTheme],
  parameters: { docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/radix/sonner' } } },
} satisfies Meta;
export default meta;

export const Example: StoryObj<typeof meta> = { render: () => <><Demo />{createPortal(<Toaster />, document.body)}</> };
