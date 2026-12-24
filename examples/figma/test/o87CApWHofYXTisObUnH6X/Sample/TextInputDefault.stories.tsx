import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { TextInputDefault } from './TextInputDefault';

const meta = {
  title: "test/Sample/TextInput/Default",
  component: TextInputDefault,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-2" } } },
} satisfies Meta<typeof TextInputDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onChange: fn() },
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox');
    await userEvent.type(input, 'Sprout');
    await expect(input).toHaveValue('Sprout');
    await userEvent.clear(input);
    input.blur();
    await expect(args.onChange).toHaveBeenCalled();
  },
};
