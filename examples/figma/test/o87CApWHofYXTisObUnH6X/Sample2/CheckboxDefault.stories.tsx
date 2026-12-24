import type { Meta, StoryObj } from '@storybook/react-vite';

import { CheckboxDefault as Sample_CheckboxDefault } from '../Sample/CheckboxDefault';

const meta = {
  title: "test/Sample 2/Checkbox/Default",
  component: Sample_CheckboxDefault,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof Sample_CheckboxDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6932: Story = {
  name: "Instance 69-32",
  render: () => <Sample_CheckboxDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-32. Source component: 17:6. Overridden fields: none. Reuses the source React component." } } },
};

export const Instance6937: Story = {
  name: "Instance 69-37",
  render: () => <Sample_CheckboxDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-37. Source component: 17:6. Overridden fields: none. Reuses the source React component." } } },
};
