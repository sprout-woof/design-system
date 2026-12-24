import type { Meta, StoryObj } from '@storybook/react-vite';

import { SelectNative as Sample_SelectNative } from '../Sample/SelectNative';

const meta = {
  title: "test/Sample 2/Select/Native",
  component: Sample_SelectNative,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof Sample_SelectNative>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6933: Story = {
  name: "Instance 69-33",
  render: () => <Sample_SelectNative />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-33. Source component: 17:9. Overridden fields: none. Reuses the source React component." } } },
};

export const Instance6938: Story = {
  name: "Instance 69-38",
  render: () => <Sample_SelectNative />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-38. Source component: 17:9. Overridden fields: none. Reuses the source React component." } } },
};
