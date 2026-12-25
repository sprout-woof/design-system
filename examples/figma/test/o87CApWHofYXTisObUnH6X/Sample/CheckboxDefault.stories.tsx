import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { CheckboxDefault } from './CheckboxDefault';

const meta = {
  title: "test/Sample/Checkbox/Default",
  component: CheckboxDefault,
  args: { label: "소식 받기" },
  argTypes: { label: { control: 'text' } },
  parameters: {
    docs: { description: { component: "켜고 끄는 체크박스입니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-6)" } },
    guide: [
      "## Figma에서 만드는 법",
      "",
      "이 샘플의 레이어입니다. 직접 만들 때 아래에 적은 레이어의 이름을 똑같이 붙입니다.",
      "",
      "```text",
      "Checkbox/Default",
      "├─ Box (프레임)",
      "└─ Label (글자, \"소식 받기\")",
      "```",
      "",
      "- 레이어는 `Box`와 `Label`만 둡니다.",
      "- 색과 크기는 정해진 스타일을 씁니다. Figma에서 바꿔도 반영되지 않습니다.",
      "",
      "## 코드에서 쓰는 법",
      "",
      "```tsx",
      "import { CheckboxDefault } from '@sprout-woof/design-system/test/Sample';",
      "import '@sprout-woof/design-system/styles.css';",
      "",
      "<CheckboxDefault\n  label=\"소식 받기\"\n  onChange={(event) => console.log(event.target.checked)}\n/>",
      "```",
      "",
      "## 받는 값",
      "",
      "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
      "",
      "| 이름 | Figma의 기본값 |",
      "| --- | --- |",
      "| `label` | 소식 받기 |",
      "",
      "그 밖에 받는 값: `<input>`의 모든 속성. 예: `checked`, `defaultChecked`, `name`. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
      "",
      "## 이벤트",
      "",
      "| 이름 | 언제 | 받는 것 |",
      "| --- | --- | --- |",
      "| `onChange` | 켜거나 끄면 | 변경 이벤트. 켜졌는지는 `event.target.checked` |",
      ""
    ],
  },
} satisfies Meta<typeof CheckboxDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onChange: fn() },
  play: async ({ args, canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox');
    await userEvent.click(checkbox);
    await expect(checkbox).toBeChecked();
    await userEvent.click(checkbox);
    checkbox.blur();
    await expect(args.onChange).toHaveBeenCalled();
  },
};
