import type { Meta, StoryObj } from '@storybook/react-vite';

import { ButtonSecondary as Sample_ButtonSecondary } from '../Sample/ButtonSecondary';

const meta = {
  title: "test/Sample 2/Button/Secondary",
  component: Sample_ButtonSecondary,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof Sample_ButtonSecondary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6930: Story = {
  name: "Instance 69-30",
  render: () => <Sample_ButtonSecondary />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-30. Source component: 13:2. Overridden fields: none. Reuses the source React component." } } },
};
