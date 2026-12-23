import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { VisibilityExample } from './VisibilityExample';
import { VisibilityExampleInstance4919 } from './VisibilityExampleInstance4919';

const meta = {
  title: "test/Sample/Visibility/Example",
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

export const Instance4919: Story = {
  name: "Instance 49-19",
  render: () => <VisibilityExampleInstance4919 />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=49-19. Source component: 45:17. Overridden fields: none." } } },
};
