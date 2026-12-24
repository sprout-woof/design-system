import type { Meta, StoryObj } from '@storybook/react-vite';

import { RadioGroupDefault as Sample_RadioGroupDefault } from '../Sample/RadioGroupDefault';

const meta = {
  title: "test/Sample 2/RadioGroup/Default",
  component: Sample_RadioGroupDefault,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof Sample_RadioGroupDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6944: Story = {
  name: "Instance 69-44",
  render: () => <Sample_RadioGroupDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-44. Source component: 32:27. Overridden fields: none. Reuses the source React component." } } },
};
