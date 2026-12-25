import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ChatInputDefault } from './ChatInputDefault';

const meta = {
  title: "test/Sample/ChatInput/Default",
  component: ChatInputDefault,
  args: { placeholder: "메시지 입력", button: "보내기" },
  argTypes: { placeholder: { control: 'text' }, button: { control: 'text' } },
  parameters: {
    docs: { canvas: { sourceState: 'none' }, description: { component: "다른 컴포넌트의 인스턴스를 조립해 만든 컴포넌트입니다. 안에 있는 컴포넌트의 원본이 바뀌면 함께 바뀝니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=105-88)" } },
    guide: {
      "layers": [
        {
          "depth": 0,
          "name": "ChatInput/Default",
          "kind": "component"
        },
        {
          "depth": 1,
          "name": "TextInput/Default",
          "kind": "instance"
        },
        {
          "depth": 1,
          "name": "SendButton",
          "kind": "instance",
          "note": "Button/Primary"
        }
      ],
      "designer": [
        "- 화면마다 바꿔 써야 하는 글자 레이어에는 `Title`처럼 영문 이름을 붙입니다. 이름이 겹치거나 글자 내용과 같으면 글자가 고정됩니다.",
        "- 버튼처럼 같은 종류를 여러 개 넣으면 레이어 이름을 `SendButton`처럼 영문으로 다르게 붙입니다. 그래야 어느 버튼을 눌렀는지 구분합니다.",
        "",
        "## 화면마다 바꿀 수 있는 글자",
        "",
        "- 메시지 입력",
        "- 보내기",
        "",
        "## 안에 있는 컴포넌트",
        "",
        "- [TextInput/Default](?path=/docs/test-sample-textinput-default--docs)",
        "- [Button/Primary](?path=/docs/test-sample-button-primary--docs)",
        "",
        "## 누르거나 입력하면",
        "",
        "- **TextInput/Default 입력하기**: 앱에서 동작을 연결할 수 있습니다.",
        "- **SendButton 누르기**: 앱에서 동작을 연결할 수 있습니다.",
        ""
      ],
      "developer": [
        "```tsx",
        "import { ChatInputDefault } from '@sprout-woof/design-system/test/Sample';",
        "import '@sprout-woof/design-system/styles.css';",
        "",
        "<ChatInputDefault\n  placeholder=\"메시지 입력\"\n  button=\"보내기\"\n  onTextInputChange={(event) => console.log(event.target.value)}\n  onButtonClick={() => console.log('눌렀습니다')}\n/>",
        "```",
        "",
        "### 받는 값",
        "",
        "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
        "",
        "| 이름 | Figma의 기본값 |",
        "| --- | --- |",
        "| `placeholder` | 메시지 입력 |",
        "| `button` | 보내기 |",
        "",
        "그 밖에 받는 값: `<div>`의 모든 속성. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
        "",
        "- 글자 레이어의 이름이 값의 이름이 됩니다(`Sub Title` → `subTitle`).",
        "",
        "### 이벤트",
        "",
        "| 이름 | 언제 | 받는 것 | 어디서 |",
        "| --- | --- | --- | --- |",
        "| `onTextInputChange` | 값이 바뀌면 | 변경 이벤트. 값은 `event.target.value` | TextInput/Default |",
        "| `onButtonClick` | 누르면 | 클릭 이벤트 | Button/Primary |",
        ""
      ]
    },
  },
} satisfies Meta<typeof ChatInputDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onTextInputChange: fn(), onButtonClick: fn() },
  play: async ({ args, canvasElement }) => {
    await userEvent.type(within(canvasElement).getAllByRole('textbox')[0], 'Sprout');
    await expect(args.onTextInputChange).toHaveBeenCalled();
    await userEvent.click(within(canvasElement).getAllByRole('button')[0]);
    await expect(args.onButtonClick).toHaveBeenCalled();
  },
};
