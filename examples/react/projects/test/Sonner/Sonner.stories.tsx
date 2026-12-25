// Made by scripts/react-library. The changes are in overrides.json and instances/ here, and in ../theme.json.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Example } from '../../../Sonner.stories';
import { withProject } from '../../../theme';

const meta = {
  title: "test/React/Sonner",
  decorators: [withProject("test", 'Sonner')],
  parameters: { reactProject: "test", docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/radix/sonner' } } },
} satisfies Meta;
export default meta;

export const Original: StoryObj = { render: Example.render, play: Example.play };
