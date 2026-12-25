import type { Meta, StoryObj } from '@storybook/react-vite';
import Demo from './demos/tooltip';
import { withTheme } from './theme';
import { TooltipProvider } from './ui/tooltip';

const meta = {
  title: 'React/Tooltip',
  decorators: [withTheme],
} satisfies Meta;
export default meta;

export const Example: StoryObj = { render: () => <TooltipProvider><Demo /></TooltipProvider> };
