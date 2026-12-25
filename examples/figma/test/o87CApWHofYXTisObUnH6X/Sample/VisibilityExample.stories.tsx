import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { VisibilityExample } from './VisibilityExample';

const meta = {
  title: "test/Sample/Visibility/Example",
  component: VisibilityExample,
  args: { secondary: "Target disappears" },
  argTypes: { secondary: { control: 'text' } },
  parameters: {
    docs: { description: { component: "다른 컴포넌트의 인스턴스를 조립해 만든 컴포넌트입니다. 안에 있는 컴포넌트의 원본이 바뀌면 함께 바뀝니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=45-17)" } },
    guide: [
      "## Figma에서 만드는 법",
      "",
      "이 샘플의 레이어입니다.",
      "",
      "```text",
      "Visibility/Example",
      "├─ Actions (프레임)",
      "│  └─ Button/Primary (인스턴스, 2개)",
      "└─ Button/Secondary (인스턴스)",
      "```",
      "",
      "- 글자 레이어 이름이 값의 이름이 됩니다. 이름이 겹치거나 글자 내용과 같으면 글자를 고정합니다.",
      "- 안에 있는 컴포넌트의 입력과 클릭은 아래 이벤트로 받습니다. 같은 종류가 여러 개면 레이어 이름을 `SendButton`처럼 영문으로 다르게 붙여야 이벤트가 생깁니다.",
      "",
      "## 안에 있는 컴포넌트",
      "",
      "- [Button/Primary](?path=/docs/test-sample-button-primary--docs)",
      "- [Button/Secondary](?path=/docs/test-sample-button-secondary--docs)",
      "",
      "## 코드에서 쓰는 법",
      "",
      "```tsx",
      "import { VisibilityExample } from '@sprout-woof/design-system/test/Sample';",
      "import '@sprout-woof/design-system/styles.css';",
      "",
      "<VisibilityExample\n  secondary=\"Target disappears\"\n  onButtonSecondaryClick={() => console.log('눌렀습니다')}\n/>",
      "```",
      "",
      "## 받는 값",
      "",
      "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
      "",
      "| 이름 | Figma의 기본값 |",
      "| --- | --- |",
      "| `secondary` | Target disappears |",
      "",
      "그 밖에 받는 값: `<div>`의 모든 속성. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
      "",
      "## 이벤트",
      "",
      "| 이름 | 언제 | 받는 것 | 어디서 |",
      "| --- | --- | --- | --- |",
      "| `onButtonSecondaryClick` | 누르면 | 클릭 이벤트 | Button/Secondary |",
      ""
    ],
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
