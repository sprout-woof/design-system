import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ButtonPrimary } from './ButtonPrimary';

const meta = {
  title: "test/Sample/Button/Primary",
  component: ButtonPrimary,
  args: { children: "버튼 라벨" },
  argTypes: { children: { control: 'text' } },
  parameters: {
    docs: { canvas: { sourceState: 'none' }, description: { component: "누르는 버튼입니다. 이름이 `Button/`으로 시작하면 모두 버튼이 됩니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=2-5)" } },
    guide: {
      "layers": [
        {
          "depth": 0,
          "name": "Button/Primary",
          "kind": "component"
        },
        {
          "depth": 1,
          "name": "Label",
          "kind": "text",
          "note": "버튼 라벨"
        }
      ],
      "designer": [
        "- 글자 레이어는 하나만 둡니다. 두 개 이상이면 글자가 고정됩니다.",
        "- 색, 크기, 모서리, 여백은 Figma에서 읽습니다. Variable을 연결하면 디자인 토큰을 씁니다.",
        "- `Hover`, `Click`, `Disabled` 인스턴스의 모양이 상태별 색으로 들어 있습니다. 마우스를 올리거나 누르면 바로 바뀝니다.",
        "",
        "## 화면마다 바꿀 수 있는 글자",
        "",
        "- 버튼 라벨",
        ""
      ],
      "developer": [
        "```tsx",
        "import { ButtonPrimary } from '@sprout-woof/design-system/test/Sample';",
        "import '@sprout-woof/design-system/styles.css';",
        "",
        "<ButtonPrimary onClick={() => console.log('눌렀습니다')}>버튼 라벨</ButtonPrimary>",
        "```",
        "",
        "### 받는 값",
        "",
        "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
        "",
        "| 이름 | Figma의 기본값 |",
        "| --- | --- |",
        "| `children` | 버튼 라벨 |",
        "",
        "그 밖에 받는 값: `<button>`의 모든 속성. 예: `disabled`, `type=\"submit\"`. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
        "",
        "",
        "### 이벤트",
        "",
        "| 이름 | 언제 | 받는 것 |",
        "| --- | --- | --- |",
        "| `onClick` | 누르면 | 클릭 이벤트 |",
        ""
      ]
    },
  },
} satisfies Meta<typeof ButtonPrimary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onClick: fn() },
  play: async ({ args, canvasElement }) => {
    const button = within(canvasElement).getByRole('button');
    await expect(button).toBeVisible();
    await userEvent.click(button);
    button.blur();
    await expect(args.onClick).toHaveBeenCalled();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button')).toBeDisabled();
  },
};

export const Instance2917: Story = {
  name: "Instance 29-17",
  args: {"style":{"backgroundColor":"var(--test__color-overrideSample)"}},
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=29-17. Source component: 2:5. Overridden fields: fills." } } },
};

export const Instance131122: Story = {
  name: "Instance 131-122",
  args: {"style":{"backgroundColor":"var(--test__color-secondary)"}},
  parameters: { docs: { description: { story: "Figma instance: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=131-122. Source component: 2:5. Overridden fields: fills, inheritFillStyleId." } } },
};
