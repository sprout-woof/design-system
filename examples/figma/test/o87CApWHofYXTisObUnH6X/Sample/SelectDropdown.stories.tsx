import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { SelectDropdown } from './SelectDropdown';

const meta = {
  title: "test/Sample/Select/Dropdown",
  component: SelectDropdown,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=32-15" } } },
} satisfies Meta<typeof SelectDropdown>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvasElement }) => {
    const trigger = within(canvasElement).getByRole('combobox');
    trigger.focus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(trigger).toHaveTextContent("작게");
    await userEvent.click(trigger);
    await userEvent.keyboard('{ArrowDown}{Escape}{ArrowDown}{Enter}');
    await expect(trigger).toHaveTextContent("보통");
    await userEvent.click(trigger);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(canvasElement);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    await userEvent.click(within(canvasElement).getByRole('option', { name: "작게" }));
    await expect(trigger).toHaveTextContent("작게");
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    trigger.blur();
    await expect(args.onValueChange).toHaveBeenCalled();
  },
};
