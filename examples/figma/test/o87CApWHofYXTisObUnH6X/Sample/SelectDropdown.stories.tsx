import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { SelectDropdown } from './SelectDropdown';

const meta = {
  title: "test/Sample/Select/Dropdown",
  component: SelectDropdown,
  args: { label: "크기", placeholder: "크기를 선택하세요", options: ["작게","보통","크게"] },
  argTypes: { label: { control: 'text' }, placeholder: { control: 'text' }, options: { control: 'object' } },
  parameters: {
    docs: { canvas: { sourceState: 'none' }, description: { component: "펼친 목록까지 직접 그리는 선택 상자입니다. 어느 기기에서나 같은 모양으로 보입니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=32-15)" } },
    guide: {
      "layers": [
        {
          "depth": 0,
          "name": "Select/Dropdown",
          "kind": "component"
        },
        {
          "depth": 1,
          "name": "Label",
          "kind": "text",
          "note": "크기"
        },
        {
          "depth": 1,
          "name": "Trigger",
          "kind": "frame"
        },
        {
          "depth": 2,
          "name": "SelectedValue",
          "kind": "text",
          "note": "크기를 선택하세요"
        },
        {
          "depth": 2,
          "name": "Chevron",
          "kind": "text",
          "note": "⌄"
        },
        {
          "depth": 1,
          "name": "Options",
          "kind": "frame"
        },
        {
          "depth": 2,
          "name": "Option",
          "kind": "frame",
          "note": "3개"
        },
        {
          "depth": 3,
          "name": "Label",
          "kind": "text",
          "note": "작게"
        }
      ],
      "designer": [
        "직접 만들 때 필요한 레이어의 이름을 위와 똑같이 붙입니다.",
        "",
        "- 레이어는 `Label`, `Trigger`, `Options`를 둡니다. `Trigger` 안에는 `SelectedValue`와 `Chevron`, 각 `Option` 안에는 `Label`을 넣습니다.",
        "- 선택지의 글자는 서로 달라야 합니다.",
        "- 방향키, Home·End, Enter, Esc로도 고를 수 있습니다.",
        "- 색과 크기는 정해진 스타일을 씁니다. Figma에서 바꿔도 반영되지 않습니다.",
        "",
        "## 화면마다 바꿀 수 있는 글자",
        "",
        "- 크기",
        "- 크기를 선택하세요",
        "- 작게",
        "- 보통",
        "- 크게",
        ""
      ],
      "developer": [
        "```tsx",
        "import { SelectDropdown } from '@sprout-woof/design-system/test/Sample';",
        "import '@sprout-woof/design-system/styles.css';",
        "",
        "<SelectDropdown\n  label=\"크기\"\n  placeholder=\"크기를 선택하세요\"\n  options={[\"작게\",\"보통\",\"크게\"]}\n  onValueChange={(value) => console.log(value)}\n/>",
        "```",
        "",
        "### 받는 값",
        "",
        "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
        "",
        "| 이름 | Figma의 기본값 |",
        "| --- | --- |",
        "| `label` | 크기 |",
        "| `placeholder` | 크기를 선택하세요 |",
        "| `options` | 작게, 보통, 크게 |",
        "",
        "그 밖에 받는 값: `value`, `defaultValue`, `name`, `disabled`와 `<div>`의 속성. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
        "",
        "- `options`에는 글자(`\"카드\"`)나 값과 글자(`{ value: \"card\", label: \"카드\" }`)를 넣습니다.",
        "",
        "### 이벤트",
        "",
        "| 이름 | 언제 | 받는 것 |",
        "| --- | --- | --- |",
        "| `onValueChange` | 다른 값을 고르면 | 고른 값(글자) |",
        ""
      ]
    },
  },
} satisfies Meta<typeof SelectDropdown>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvasElement }) => {
    const trigger = within(canvasElement).getByRole('combobox');
    trigger.focus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(trigger).toHaveTextContent("작게");
    await userEvent.click(trigger);
    await userEvent.keyboard('{ArrowDown}{Escape}{ArrowDown}{Enter}');
    await expect(trigger).toHaveTextContent("보통");
    await userEvent.click(trigger);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(canvasElement);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    await userEvent.click(within(canvasElement).getByRole('option', { name: "작게" }));
    await expect(trigger).toHaveTextContent("작게");
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    trigger.blur();
    await expect(args.onValueChange).toHaveBeenCalled();
  },
};
