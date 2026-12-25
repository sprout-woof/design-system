import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { SelectNative } from './SelectNative';

const meta = {
  title: "test/Sample/Select/Native",
  component: SelectNative,
  args: { label: "크기", placeholder: "크기를 선택하세요", options: ["작게","보통","크게"] },
  argTypes: { label: { control: 'text' }, placeholder: { control: 'text' }, options: { control: 'object' } },
  parameters: {
    docs: { canvas: { sourceState: 'none' }, description: { component: "브라우저 기본 선택 상자입니다. 휴대폰에서는 운영체제의 선택 화면이 열립니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-9)" } },
    guide: {
      "layers": [
        {
          "depth": 0,
          "name": "Select/Native",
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
          "name": "Field",
          "kind": "frame"
        },
        {
          "depth": 2,
          "name": "Placeholder",
          "kind": "text",
          "note": "크기를 선택하세요"
        },
        {
          "depth": 1,
          "name": "Options",
          "kind": "frame",
          "hidden": true
        },
        {
          "depth": 2,
          "name": "Option",
          "kind": "text",
          "note": "3개"
        }
      ],
      "designer": [
        "직접 만들 때 필요한 레이어의 이름을 위와 똑같이 붙입니다.",
        "",
        "- 레이어는 `Label`, `Field`, `Options`를 두고 `Field` 안에 `Placeholder`를 넣습니다.",
        "- `Options` 안의 `Option` 글자가 선택지입니다. 닫힌 모습으로 그리려면 `Options`를 숨겨 두면 됩니다.",
        "- 선택지의 글자는 서로 달라야 합니다.",
        "- 너비는 Figma를 따르고, 색과 글꼴은 정해진 스타일을 씁니다.",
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
        "import { SelectNative } from '@sprout-woof/design-system/test/Sample';",
        "import '@sprout-woof/design-system/styles.css';",
        "",
        "<SelectNative\n  label=\"크기\"\n  placeholder=\"크기를 선택하세요\"\n  options={[\"작게\",\"보통\",\"크게\"]}\n  onChange={(event) => console.log(event.target.value)}\n/>",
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
        "그 밖에 받는 값: `<select>`의 속성(`multiple` 제외). 예: `value`, `defaultValue`, `name`. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
        "",
        "- `options`에는 글자(`\"카드\"`)나 값과 글자(`{ value: \"card\", label: \"카드\" }`)를 넣습니다.",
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
} satisfies Meta<typeof SelectNative>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onChange: fn() },
  play: async ({ args, canvasElement }) => {
    const select = within(canvasElement).getByRole('combobox') as HTMLSelectElement;
    await userEvent.selectOptions(select, "작게");
    await expect(select).toHaveValue("작게");
    select.value = '';
    select.blur();
    await expect(args.onChange).toHaveBeenCalled();
  },
};
