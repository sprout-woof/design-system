import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { VisibilityExample } from './VisibilityExample';

const meta = {
  title: "test/Sample/Visibility/Example",
  component: VisibilityExample,
  args: { secondary: "Target disappears" },
  argTypes: { secondary: { control: 'text' } },
  parameters: {
    docs: { canvas: { sourceState: 'none' }, description: { component: "다른 컴포넌트의 인스턴스를 조립해 만든 컴포넌트입니다. 안에 있는 컴포넌트의 원본이 바뀌면 함께 바뀝니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=45-17)" } },
    guide: {
      "layers": [
        {
          "depth": 0,
          "name": "Visibility/Example",
          "kind": "component"
        },
        {
          "depth": 1,
          "name": "Actions",
          "kind": "frame"
        },
        {
          "depth": 2,
          "name": "Button/Primary",
          "kind": "instance",
          "note": "2개"
        },
        {
          "depth": 1,
          "name": "Button/Secondary",
          "kind": "instance"
        }
      ],
      "designer": [
        "- 화면마다 바꿔 써야 하는 글자 레이어에는 `Title`처럼 영문 이름을 붙입니다. 이름이 겹치거나 글자 내용과 같으면 글자가 고정됩니다.",
        "- 버튼처럼 같은 종류를 여러 개 넣으면 레이어 이름을 `SendButton`처럼 영문으로 다르게 붙입니다. 그래야 어느 버튼을 눌렀는지 구분합니다.",
        "",
        "## 화면마다 바꿀 수 있는 글자",
        "",
        "- Target disappears",
        "",
        "## 안에 있는 컴포넌트",
        "",
        "- [Button/Primary](?path=/docs/test-sample-button-primary--docs)",
        "- [Button/Secondary](?path=/docs/test-sample-button-secondary--docs)",
        "",
        "## 누르거나 입력하면",
        "",
        "- **Button/Primary 누르기**: Figma 프로토타입에 연결한 대로 컴포넌트 안에서 동작합니다.",
        "- **Button/Secondary 누르기**: 앱에서 동작을 연결할 수 있습니다.",
        ""
      ],
      "developer": [
        "```tsx",
        "import { VisibilityExample } from '@sprout-woof/design-system/test/Sample';",
        "import '@sprout-woof/design-system/styles.css';",
        "",
        "<VisibilityExample\n  secondary=\"Target disappears\"\n  onButtonSecondaryClick={() => console.log('눌렀습니다')}\n/>",
        "```",
        "",
        "### 받는 값",
        "",
        "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
        "",
        "| 이름 | Figma의 기본값 |",
        "| --- | --- |",
        "| `secondary` | Target disappears |",
        "",
        "그 밖에 받는 값: `<div>`의 모든 속성. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
        "",
        "- 글자 레이어의 이름이 값의 이름이 됩니다(`Sub Title` → `subTitle`).",
        "",
        "### 이벤트",
        "",
        "| 이름 | 언제 | 받는 것 | 어디서 |",
        "| --- | --- | --- | --- |",
        "| `onButtonSecondaryClick` | 누르면 | 클릭 이벤트 | Button/Secondary |",
        ""
      ]
    },
  },
} satisfies Meta<typeof VisibilityExample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onButtonSecondaryClick: fn() },
  play: async ({ canvasElement }) => {
    const button0 = canvasElement.querySelector<HTMLButtonElement>("[data-figma-node-id=\"45:19\"]");
    if (!button0) throw new Error("Missing Figma action node 45:19");
    await userEvent.click(button0);
    await expect(canvasElement.querySelector("[data-figma-node-id=\"46:19\"]")).toBeNull();
    const button1 = canvasElement.querySelector<HTMLButtonElement>("[data-figma-node-id=\"45:22\"]");
    if (!button1) throw new Error("Missing Figma action node 45:22");
    await userEvent.click(button1);
    await expect(canvasElement.querySelector("[data-figma-node-id=\"46:19\"]")).not.toBeNull();
  },
};
