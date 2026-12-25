import type { Meta, StoryObj } from '@storybook/react-vite';
import { createPortal } from 'react-dom';
import Demo from './demos/sonner';
import { open } from './open';
import { withTheme } from './theme';
import { Toaster } from './ui/sonner';

const meta = {
  title: 'React/Sonner',
  decorators: [withTheme],
} satisfies Meta;
export default meta;

export const Example: StoryObj = { render: () => <><Demo />{createPortal(<Toaster duration={Infinity} />, document.body)}</>, play: open };
