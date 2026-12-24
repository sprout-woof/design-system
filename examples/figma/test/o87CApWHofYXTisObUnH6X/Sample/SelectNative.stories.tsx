import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { SelectNative } from './SelectNative';

const meta = {
  title: "test/Sample/Select/Native",
  component: SelectNative,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-9" } } },
} satisfies Meta<typeof SelectNative>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByRole('combobox') as HTMLSelectElement;
    await userEvent.selectOptions(select, "작게");
    await expect(select).toHaveValue("작게");
    select.value = '';
    select.blur();
  },
};
