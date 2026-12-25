// Made by scripts/react-library. The changes are in overrides.json and instances/ here, and in ../theme.json.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Example } from '../../../Tooltip.stories';
import { withProject } from '../../../theme';

const meta = {
  title: "test/React/Tooltip",
  decorators: [withProject("test", 'Tooltip')],
  parameters: { reactProject: "test", docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/radix/tooltip' } } },
} satisfies Meta;
export default meta;

export const Original: StoryObj = { render: Example.render };
