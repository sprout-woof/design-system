import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { DetailsDefault } from './DetailsDefault';

const meta = {
  title: "test/Sample/Details/Default",
  component: DetailsDefault,
  args: { summary: "배송 안내", children: "주문 내역에서 배송 상태를 확인할 수 있습니다." },
  argTypes: { summary: { control: 'text' }, children: { control: 'text' } },
  parameters: {
    docs: { description: { component: "누르면 펼쳐지는 설명입니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-13)" } },
    guide: [
      "## Figma에서 만드는 법",
      "",
      "이 샘플의 레이어입니다. 직접 만들 때 아래에 적은 레이어의 이름을 똑같이 붙입니다.",
      "",
      "```text",
      "Details/Default",
      "├─ Summary (글자, \"배송 안내\")",
      "└─ Content (글자, \"주문 내역에서 배송 상태를 확인할 수 있습니다.\")",
      "```",
      "",
      "- 레이어는 `Summary`와 `Content`만 둡니다.",
      "- `summary`는 항상 보이는 제목, `children`은 펼쳤을 때 보이는 내용입니다.",
      "- 너비는 Figma를 따르고, 색과 글꼴은 정해진 스타일을 씁니다.",
      "",
      "## 코드에서 쓰는 법",
      "",
      "```tsx",
      "import { DetailsDefault } from '@sprout-woof/design-system/test/Sample';",
      "import '@sprout-woof/design-system/styles.css';",
      "",
      "<DetailsDefault summary=\"배송 안내\">주문 내역에서 배송 상태를 확인할 수 있습니다.</DetailsDefault>",
      "```",
      "",
      "## 받는 값",
      "",
      "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
      "",
      "| 이름 | Figma의 기본값 |",
      "| --- | --- |",
      "| `summary` | 배송 안내 |",
      "| `children` | 주문 내역에서 배송 상태를 확인할 수 있습니다. |",
      "",
      "그 밖에 받는 값: `<details>`의 모든 속성. 예: `open`. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
      ""
    ],
  },
} satisfies Meta<typeof DetailsDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    const details = canvasElement.querySelector('details');
    const summary = within(canvasElement).getByText("배송 안내");
    await userEvent.click(summary);
    await expect(details).toHaveAttribute('open');
    await userEvent.click(summary);
    summary.blur();
  },
};
