import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { TextInputDefault } from './TextInputDefault';

const meta = {
  title: "Sample/test (o87CApWHofYXTisObUnH6X)/Page 1 (0-1)/TextInput/Default",
  component: TextInputDefault,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-2" } } },
} satisfies Meta<typeof TextInputDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox');
    await userEvent.type(input, 'Sprout');
    await expect(input).toHaveValue('Sprout');
    await userEvent.clear(input);
    input.blur();
  },
};

export const Instance183: Story = {
  name: "Instance 18-3",
  render: () => <TextInputDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=18-3. Source component: 17:2. Overridden fields: none. Reuses the source React component." } } },
};
