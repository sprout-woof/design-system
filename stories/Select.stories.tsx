import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { SelectSample } from '../examples/semantic-elements/Samples';

const meta = {
  title: 'Sample/Forms/Select/Native',
  component: SelectSample,
  parameters: { docs: { description: { component: '[Figma Select/Native](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=17-9)를 참고한 로컬 HTML 샘플입니다. `<select>`는 목록에서 값을 하나 고릅니다. Figma에서 자동 변환한 코드는 아닙니다.' } } },
} satisfies Meta<typeof SelectSample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByRole('combobox', { name: '크기' });
    await userEvent.selectOptions(select, 'medium');
    await expect(select).toHaveValue('medium');
  },
};
