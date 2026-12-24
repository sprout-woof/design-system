import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ButtonPrimary } from './ButtonPrimary';

const meta = {
  title: "test/Sample/Button/Primary",
  component: ButtonPrimary,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=2-5" } } },
} satisfies Meta<typeof ButtonPrimary>;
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

export const Instance2917: Story = {
  name: "Instance 29-17",
  args: {"style":{"backgroundColor":"var(--test__color-overrideSample)"}},
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=29-17. Source component: 2:5. Overridden fields: fills." } } },
};
