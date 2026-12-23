import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { DetailsDefault } from './DetailsDefault';

const meta = {
  title: "Sample/test (o87CApWHofYXTisObUnH6X)/Sample (0-1)/Details/Default",
  component: DetailsDefault,
  parameters: { docs: { description: { component: "Figma source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-13" } } },
} satisfies Meta<typeof DetailsDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const details = canvasElement.querySelector('details');
    const summary = within(canvasElement).getByText("배송 안내");
    await userEvent.click(summary);
    await expect(details).toHaveAttribute('open');
    await userEvent.click(summary);
    summary.blur();
  },
};

export const Instance1814: Story = {
  name: "Instance 18-14",
  render: () => <DetailsDefault />,
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=18-14. Source component: 17:13. Overridden fields: none. Reuses the source React component." } } },
};
