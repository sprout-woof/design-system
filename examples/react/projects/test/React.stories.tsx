// Made by scripts/react-library. The changes are in overrides.json.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Example as AlertExample } from '../../Alert.stories';
import { Example as CalendarExample } from '../../Calendar.stories';
import { Example as DialogExample } from '../../Dialog.stories';
import { Example as SonnerExample } from '../../Sonner.stories';
import { Example as TooltipExample } from '../../Tooltip.stories';
import { withProject } from '../../theme';

const meta = {
  title: "test/React",
  decorators: [withProject("test")],
  parameters: { reactProject: "test" },
} satisfies Meta;
export default meta;
type Story = StoryObj;

export const Alert: Story = { render: AlertExample.render };
export const Calendar: Story = { render: CalendarExample.render };
export const Dialog: Story = { render: DialogExample.render, play: DialogExample.play };
export const Sonner: Story = { render: SonnerExample.render, play: SonnerExample.play };
export const Tooltip: Story = { render: TooltipExample.render };
