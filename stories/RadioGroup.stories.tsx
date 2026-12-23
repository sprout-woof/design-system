import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { RadioGroupDefault } from '../examples/figma-semantic/RadioGroupDefault';

const meta = {
  title: 'Sample/Forms/RadioGroup',
  component: RadioGroupDefault,
  parameters: { docs: { description: { component: '[Figma RadioGroup/Default](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=32-27)의 `RadioOption`들을 같은 이름의 네이티브 라디오 입력으로 변환합니다.' } } },
} satisfies Meta<typeof RadioGroupDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: '배송 방법' });
    const fast = within(group).getByRole('radio', { name: '빠른 배송' });
    await userEvent.click(fast);
    await expect(fast).toBeChecked();
    await expect(within(group).getByRole('radio', { name: '일반 배송' })).not.toBeChecked();
  },
};
