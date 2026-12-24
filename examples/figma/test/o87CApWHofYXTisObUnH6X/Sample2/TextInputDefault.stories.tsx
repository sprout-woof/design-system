import type { Meta, StoryObj } from '@storybook/react-vite';

import { TextInputDefault as Sample_TextInputDefault } from '../Sample/TextInputDefault';

const meta = {
  title: "test/Sample 2/TextInput/Default",
  component: Sample_TextInputDefault,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof Sample_TextInputDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6931: Story = {
  name: "Instance 69-31",
  render: () => <Sample_TextInputDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-31. Source component: 17:2. Overridden fields: none. Reuses the source React component." } } },
};

export const Instance6936: Story = {
  name: "Instance 69-36",
  render: () => <Sample_TextInputDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-36. Source component: 17:2. Overridden fields: none. Reuses the source React component." } } },
};
