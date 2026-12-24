import type { Meta, StoryObj } from '@storybook/react-vite';

import { DetailsDefault as Sample_DetailsDefault } from '../Sample/DetailsDefault';

const meta = {
  title: "test/Sample 2/Details/Default",
  component: Sample_DetailsDefault,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof Sample_DetailsDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6934: Story = {
  name: "Instance 69-34",
  render: () => <Sample_DetailsDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-34. Source component: 17:13. Overridden fields: none. Reuses the source React component." } } },
};

export const Instance6939: Story = {
  name: "Instance 69-39",
  render: () => <Sample_DetailsDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-39. Source component: 17:13. Overridden fields: none. Reuses the source React component." } } },
};
