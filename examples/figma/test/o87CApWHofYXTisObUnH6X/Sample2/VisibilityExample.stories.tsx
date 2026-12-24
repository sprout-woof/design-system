import type { Meta, StoryObj } from '@storybook/react-vite';

import { VisibilityExampleInstance6945 } from './VisibilityExampleInstance6945';
import { VisibilityExampleInstance6947 } from './VisibilityExampleInstance6947';

const meta = {
  title: "test/Sample 2/Visibility/Example",
  component: VisibilityExampleInstance6945,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof VisibilityExampleInstance6945>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6945: Story = {
  name: "Instance 69-45",
  render: () => <VisibilityExampleInstance6945 />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-45. Source component: 45:17. Overridden fields: none." } } },
};

export const Instance6947: Story = {
  name: "Instance 69-47",
  render: () => <VisibilityExampleInstance6947 />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-47. Source component: 45:17. Overridden fields: none." } } },
};
