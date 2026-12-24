import type { Meta, StoryObj } from '@storybook/react-vite';

import { SelectDropdown as Sample_SelectDropdown } from '../Sample/SelectDropdown';

const meta = {
  title: "test/Sample 2/Select/Dropdown",
  component: Sample_SelectDropdown,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof Sample_SelectDropdown>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6943: Story = {
  name: "Instance 69-43",
  render: () => <Sample_SelectDropdown />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-43. Source component: 32:15. Overridden fields: none. Reuses the source React component." } } },
};
