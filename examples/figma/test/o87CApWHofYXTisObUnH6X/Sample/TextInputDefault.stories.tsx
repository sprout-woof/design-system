import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { TextInputDefault } from './TextInputDefault';

const meta = {
  title: "test/Sample/TextInput/Default",
  component: TextInputDefault,
  args: { label: "이름", placeholder: "이름을 입력하세요" },
  argTypes: { label: { control: 'text' }, placeholder: { control: 'text' } },
  parameters: {
    docs: { canvas: { sourceState: 'none' }, description: { component: "한 줄 글자를 입력하는 칸입니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-2)" } },
    guide: {
      "layers": [
        {
          "depth": 0,
          "name": "TextInput/Default",
          "kind": "component"
        },
        {
          "depth": 1,
          "name": "Label",
          "kind": "text",
          "note": "이름"
        },
        {
          "depth": 1,
          "name": "Field",
          "kind": "frame"
        },
        {
          "depth": 2,
          "name": "Placeholder",
          "kind": "text",
          "note": "이름을 입력하세요"
        }
      ],
      "designer": [
        "직접 만들 때 필요한 레이어의 이름을 위와 똑같이 붙입니다.",
        "",
        "- 레이어는 `Label`과 `Field`, `Field` 안의 `Placeholder`만 둡니다. 하나라도 없거나 다른 레이어가 있으면 변환하지 않습니다.",
        "- 색, 테두리, 모서리, 여백, 글꼴은 Figma에서 읽습니다. 입력한 글자는 `Label`의 색을 씁니다.",
        "- 바깥 너비에 맞춰 늘어나게 하려면 `Field`의 너비를 Fill로 둡니다.",
        "- 라벨을 보이지 않게 하려면 `Label` 레이어를 숨깁니다. 화면 낭독기는 계속 읽으므로 글자는 알맞게 적어 둡니다.",
        "",
        "## 화면마다 바꿀 수 있는 글자",
        "",
        "- 이름",
        "- 이름을 입력하세요",
        ""
      ],
      "developer": [
        "```tsx",
        "import { TextInputDefault } from '@sprout-woof/design-system/test/Sample';",
        "import '@sprout-woof/design-system/styles.css';",
        "",
        "<TextInputDefault\n  label=\"이름\"\n  placeholder=\"이름을 입력하세요\"\n  onChange={(event) => console.log(event.target.value)}\n/>",
        "```",
        "",
        "### 받는 값",
        "",
        "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
        "",
        "| 이름 | Figma의 기본값 |",
        "| --- | --- |",
        "| `label` | 이름 |",
        "| `placeholder` | 이름을 입력하세요 |",
        "",
        "그 밖에 받는 값: `<input>`의 모든 속성. 예: `value`, `disabled`, `name`, `type=\"email\"`. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
        "",
        "- 코드에서 라벨은 `labelStyle`, 입력칸은 `fieldStyle`로 모양을 바꿉니다.",
        "",
        "### 이벤트",
        "",
        "| 이름 | 언제 | 받는 것 |",
        "| --- | --- | --- |",
        "| `onChange` | 값이 바뀌면 | 변경 이벤트. 값은 `event.target.value` |",
        ""
      ]
    },
  },
} satisfies Meta<typeof TextInputDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onChange: fn() },
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox');
    await userEvent.type(input, 'Sprout');
    await expect(input).toHaveValue('Sprout');
    await userEvent.clear(input);
    input.blur();
    await expect(args.onChange).toHaveBeenCalled();
  },
};
