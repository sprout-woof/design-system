import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { RadioGroupDefault } from './RadioGroupDefault';

const meta = {
  title: "test/Sample/RadioGroup/Default",
  component: RadioGroupDefault,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=32-27" } } },
} satisfies Meta<typeof RadioGroupDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvasElement }) => {
    const radios = within(within(canvasElement).getByRole('group')).getAllByRole('radio') as HTMLInputElement[];
    for (const radio of radios) {
      await userEvent.click(radio);
      await expect(radios.filter((item) => item.checked)).toEqual([radio]);
    }
    radios.forEach((radio) => { radio.checked = false; radio.blur(); });
    await expect(args.onValueChange).toHaveBeenCalled();
  },
};
