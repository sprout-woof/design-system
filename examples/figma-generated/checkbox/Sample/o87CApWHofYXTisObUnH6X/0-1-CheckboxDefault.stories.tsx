import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { CheckboxDefault } from './CheckboxDefault';

const meta = {
  title: "Sample/test (o87CApWHofYXTisObUnH6X)/Page 1 (0-1)/Checkbox/Default",
  component: CheckboxDefault,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-6" } } },
} satisfies Meta<typeof CheckboxDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox');
    await userEvent.click(checkbox);
    await expect(checkbox).toBeChecked();
    await userEvent.click(checkbox);
    checkbox.blur();
  },
};

export const Instance187: Story = {
  name: "Instance 18-7",
  render: () => <CheckboxDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=18-7. Source component: 17:6. Overridden fields: none. Reuses the source React component." } } },
};
