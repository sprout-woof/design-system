import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { CheckboxDefault } from './CheckboxDefault';

const meta = {
  title: "test/Sample/Checkbox/Default",
  component: CheckboxDefault,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-6" } } },
} satisfies Meta<typeof CheckboxDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onChange: fn() },
  play: async ({ args, canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox');
    await userEvent.click(checkbox);
    await expect(checkbox).toBeChecked();
    await userEvent.click(checkbox);
    checkbox.blur();
    await expect(args.onChange).toHaveBeenCalled();
  },
};
