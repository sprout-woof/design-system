import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ButtonSecondary } from '../examples/variable-button/ButtonSecondary';

const meta = {
  title: 'Sample/Actions/Button/Secondary',
  component: ButtonSecondary,
  parameters: { docs: { description: { component: '[Figma 원본 Button/Secondary](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=13-2) 노드 13:2에서 생성했습니다. Primary의 자식이나 variant가 아닌 별도 컴포넌트입니다. 클릭 동작은 변환 범위에 포함되지 않습니다.' } } },
} satisfies Meta<typeof ButtonSecondary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Secondary' })).toBeVisible();
  },
};
