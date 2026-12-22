import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ButtonPrimary } from '../examples/variable-button/ButtonPrimary';

const meta = {
  title: 'Sample/Actions/Button/Primary',
  component: ButtonPrimary,
  parameters: {
    docs: {
      description: {
        component: '[Figma 원본 Button/Primary](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-5) 노드 2:5에서 생성했습니다.',
      },
    },
  },
} satisfies Meta<typeof ButtonPrimary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Button' })).toBeVisible();
  },
};
