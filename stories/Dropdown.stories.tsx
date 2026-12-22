import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { SelectDropdown } from '../examples/figma-semantic/SelectDropdown';

const meta = {
  title: 'Sample/Forms/Select/Dropdown',
  component: SelectDropdown,
  parameters: { docs: { description: { component: '[Figma Select/Dropdown](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=32-15)의 `Trigger`와 `Options`를 함께 변환한 선택형 드롭다운입니다. 옵션을 열어 하나를 고릅니다.' } } },
} satisfies Meta<typeof SelectDropdown>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox', { name: '크기' });
    trigger.focus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(trigger).toHaveTextContent('작게');
    await userEvent.click(trigger);
    await userEvent.keyboard('{ArrowDown}{Escape}{ArrowDown}{Enter}');
    await expect(trigger).toHaveTextContent('보통');
    await userEvent.click(trigger);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(canvasElement);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    await userEvent.click(canvas.getByRole('option', { name: '보통' }));
    await expect(trigger).toHaveTextContent('보통');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    trigger.focus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(trigger).toHaveTextContent('크게');
  },
};
