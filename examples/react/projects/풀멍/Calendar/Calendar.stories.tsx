// Made by scripts/react-library. The changes are in overrides.json and instances/ here, and in ../theme.json.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Example } from '../../../Calendar.stories';
import { withProject } from '../../../theme';

const meta = {
  title: "풀멍/React/Calendar",
  decorators: [withProject("풀멍", 'Calendar')],
  parameters: { reactProject: "풀멍", docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/radix/calendar' } } },
} satisfies Meta;
export default meta;

export const Original: StoryObj = { render: Example.render };
