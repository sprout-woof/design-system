import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { ButtonPrimary } from './ButtonPrimary';
import { ButtonPrimaryInstance2917 } from './ButtonPrimaryInstance2917';

const meta = {
  title: "test/Sample/Button/Primary",
  component: ButtonPrimary,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=2-5" } } },
} satisfies Meta<typeof ButtonPrimary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button')).toBeVisible();
  },
};

export const Instance2917: Story = {
  name: "Instance 29-17",
  render: () => <ButtonPrimaryInstance2917 />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=29-17. Source component: 2:5. Overridden fields: fills." } } },
};
