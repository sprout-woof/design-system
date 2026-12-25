import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { RadioGroupDefault } from './RadioGroupDefault';

const meta = {
  title: "test/Sample/RadioGroup/Default",
  component: RadioGroupDefault,
  args: { label: "배송 방법", options: ["일반 배송","빠른 배송","직접 수령"] },
  argTypes: { label: { control: 'text' }, options: { control: 'object' } },
  parameters: {
    docs: { description: { component: "여러 항목 중 하나를 고르는 라디오 묶음입니다.\n\n[Figma에서 열기](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=32-27)" } },
    guide: [
      "## Figma에서 만드는 법",
      "",
      "이 샘플의 레이어입니다. 직접 만들 때 아래에 적은 레이어의 이름을 똑같이 붙입니다.",
      "",
      "```text",
      "RadioGroup/Default",
      "├─ Legend (글자, \"배송 방법\")",
      "└─ RadioOption (프레임, 3개)",
      "   ├─ Radio (도형)",
      "   └─ Label (글자, \"일반 배송\")",
      "```",
      "",
      "- `Legend` 하나와 `RadioOption`을 한 개 이상 둡니다. 각 `RadioOption` 안에는 `Radio`와 `Label`을 넣습니다.",
      "- 항목의 글자는 서로 달라야 합니다.",
      "- `options`에는 글자(`\"카드\"`)나 값과 글자(`{ value: \"card\", label: \"카드\" }`)를 넣습니다.",
      "- 폼으로 제출하려면 `name`을 넘깁니다.",
      "- 색과 크기는 정해진 스타일을 씁니다. Figma에서 바꿔도 반영되지 않습니다.",
      "",
      "## 코드에서 쓰는 법",
      "",
      "```tsx",
      "import { RadioGroupDefault } from '@sprout-woof/design-system/test/Sample';",
      "import '@sprout-woof/design-system/styles.css';",
      "",
      "<RadioGroupDefault\n  label=\"배송 방법\"\n  options={[\"일반 배송\",\"빠른 배송\",\"직접 수령\"]}\n  onValueChange={(value) => console.log(value)}\n/>",
      "```",
      "",
      "## 받는 값",
      "",
      "넘기지 않으면 Figma의 글자를 그대로 씁니다.",
      "",
      "| 이름 | Figma의 기본값 |",
      "| --- | --- |",
      "| `label` | 배송 방법 |",
      "| `options` | 일반 배송, 빠른 배송, 직접 수령 |",
      "",
      "그 밖에 받는 값: `value`, `defaultValue`, `name`, `required`와 `<fieldset>`의 속성. 바깥 모양은 `style`과 `className`으로 바꿉니다.",
      "",
      "## 이벤트",
      "",
      "| 이름 | 언제 | 받는 것 |",
      "| --- | --- | --- |",
      "| `onValueChange` | 다른 값을 고르면 | 고른 값(글자) |",
      ""
    ],
  },
} satisfies Meta<typeof RadioGroupDefault>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvasElement }) => {
    const radios = within(within(canvasElement).getByRole('group')).getAllByRole('radio') as HTMLInputElement[];
    for (const radio of radios) {
      await userEvent.click(radio);
      await expect(radios.filter((item) => item.checked)).toEqual([radio]);
    }
    radios.forEach((radio) => { radio.checked = false; radio.blur(); });
    await expect(args.onValueChange).toHaveBeenCalled();
  },
};
