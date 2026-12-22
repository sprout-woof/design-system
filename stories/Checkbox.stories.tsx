import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { CheckboxSample } from '../examples/semantic-elements/Samples';

const meta = {
  title: 'Sample/Forms/Checkbox',
  component: CheckboxSample,
  parameters: { docs: { description: { component: '[Figma Checkbox/Default](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=17-6)를 참고한 로컬 HTML 샘플입니다. `<input type="checkbox">`는 독립적인 참/거짓 선택에 사용합니다. Figma에서 자동 변환한 코드는 아닙니다.' } } },
} satisfies Meta<typeof CheckboxSample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox', { name: '소식 받기' });
    await userEvent.click(checkbox);
    await expect(checkbox).toBeChecked();
  },
};
