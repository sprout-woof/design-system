import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { DisclosureSample } from '../examples/semantic-elements/Samples';

const meta = {
  title: 'Sample/Disclosure/Details',
  component: DisclosureSample,
  parameters: { docs: { description: { component: '[Figma Details/Default](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=17-13)를 참고한 로컬 HTML 샘플입니다. `<details>`와 `<summary>`는 추가 정보를 펼칩니다. 값을 선택하는 Select와 다르며, Figma에서 자동 변환한 코드는 아닙니다.' } } },
} satisfies Meta<typeof DisclosureSample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const details = canvasElement.querySelector('details');
    await userEvent.click(within(canvasElement).getByText('배송 안내'));
    await expect(details).toHaveAttribute('open');
  },
};
