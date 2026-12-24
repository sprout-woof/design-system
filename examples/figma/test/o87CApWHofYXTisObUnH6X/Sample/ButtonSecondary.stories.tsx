import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ButtonSecondary } from './ButtonSecondary';

const meta = {
  title: "test/Sample/Button/Secondary",
  component: ButtonSecondary,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=13-2" } } },
} satisfies Meta<typeof ButtonSecondary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onClick: fn() },
  play: async ({ args, canvasElement }) => {
    const button = within(canvasElement).getByRole('button');
    await expect(button).toBeVisible();
    await userEvent.click(button);
    button.blur();
    await expect(args.onClick).toHaveBeenCalled();
  },
};
