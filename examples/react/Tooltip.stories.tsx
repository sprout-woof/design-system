import type { Meta, StoryObj } from '@storybook/react-vite';
import Demo from './demos/tooltip';
import { withTheme } from './theme';
import { TooltipProvider } from './ui/tooltip';

const meta = {
  title: 'React/Tooltip',
  decorators: [withTheme],
  parameters: { docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/radix/tooltip' } } },
} satisfies Meta;
export default meta;

export const Example: StoryObj<typeof meta> = { render: () => <TooltipProvider><Demo /></TooltipProvider> };
