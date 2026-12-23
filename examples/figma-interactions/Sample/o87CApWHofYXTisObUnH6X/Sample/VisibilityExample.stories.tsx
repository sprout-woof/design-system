import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { VisibilityExample } from './VisibilityExample';

const meta = {
  title: "Sample/test (o87CApWHofYXTisObUnH6X)/Sample (0-1)/Visibility/Example",
  component: VisibilityExample,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=45-17" } } },
} satisfies Meta<typeof VisibilityExample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const button0 = canvasElement.querySelector<HTMLButtonElement>("[data-figma-node-id=\"45:19\"]");
    if (!button0) throw new Error("Missing Figma action node 45:19");
    await userEvent.click(button0);
    await expect(canvasElement.querySelector("[data-figma-node-id=\"46:19\"]")).toBeNull();
    const button1 = canvasElement.querySelector<HTMLButtonElement>("[data-figma-node-id=\"45:22\"]");
    if (!button1) throw new Error("Missing Figma action node 45:22");
    await userEvent.click(button1);
    await expect(canvasElement.querySelector("[data-figma-node-id=\"46:19\"]")).not.toBeNull();
  },
};
