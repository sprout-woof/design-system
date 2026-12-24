import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { SelectNative } from './SelectNative';

const meta = {
  title: "test/Sample/Select/Native",
  component: SelectNative,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-9" } } },
} satisfies Meta<typeof SelectNative>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onChange: fn() },
  play: async ({ args, canvasElement }) => {
    const select = within(canvasElement).getByRole('combobox') as HTMLSelectElement;
    await userEvent.selectOptions(select, "작게");
    await expect(select).toHaveValue("작게");
    select.value = '';
    select.blur();
    await expect(args.onChange).toHaveBeenCalled();
  },
};
