import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { SelectNative } from './SelectNative';

const meta = {
  title: "Sample/test (o87CApWHofYXTisObUnH6X)/Sample (0-1)/Select/Native",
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

export const Instance1810: Story = {
  name: "Instance 18-10",
  render: () => <SelectNative />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=18-10. Source component: 17:9. Overridden fields: none. Reuses the source React component." } } },
};
