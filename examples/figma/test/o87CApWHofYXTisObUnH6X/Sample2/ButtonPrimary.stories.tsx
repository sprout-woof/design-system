import type { Meta, StoryObj } from '@storybook/react-vite';

import { ButtonPrimary as Sample_ButtonPrimary } from '../Sample/ButtonPrimary';
import { ButtonPrimaryInstance6942 } from './ButtonPrimaryInstance6942';

const meta = {
  title: "test/Sample 2/Button/Primary",
  component: Sample_ButtonPrimary,
  parameters: { docs: { description: { component: "Figma instance" } } },
} satisfies Meta<typeof Sample_ButtonPrimary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Instance6928: Story = {
  name: "Instance 69-28",
  render: () => <Sample_ButtonPrimary />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-28. Source component: 2:5. Overridden fields: none. Reuses the source React component." } } },
};

export const Instance6929: Story = {
  name: "Instance 69-29",
  render: () => <Sample_ButtonPrimary />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-29. Source component: 2:5. Overridden fields: none. Reuses the source React component." } } },
};

export const Instance6941: Story = {
  name: "Instance 69-41",
  render: () => <Sample_ButtonPrimary />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-41. Source component: 2:5. Overridden fields: none. Reuses the source React component." } } },
};

export const Instance6942: Story = {
  name: "Instance 69-42",
  render: () => <ButtonPrimaryInstance6942 />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-42. Source component: 2:5. Overridden fields: fills." } } },
};
