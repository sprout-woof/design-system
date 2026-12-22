import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { TextInputSample } from '../examples/semantic-elements/Samples';

const meta = {
  title: 'Sample/Forms/TextInput',
  component: TextInputSample,
  parameters: { docs: { description: { component: '[Figma TextInput/Default](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=17-2)를 참고한 로컬 HTML 샘플입니다. `<input type="text">`는 한 줄의 텍스트를 받으며 `<label>`이 입력 이름을 제공합니다. Figma에서 자동 변환한 코드는 아닙니다.' } } },
} satisfies Meta<typeof TextInputSample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox', { name: '이름' });
    await userEvent.type(input, 'Sprout');
    await expect(input).toHaveValue('Sprout');
  },
};
