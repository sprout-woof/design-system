// Made by scripts/figma/output/token-stories.mjs. The values are in design-data.
import type { Meta, StoryObj } from '@storybook/react-vite';
import tokens from "../../design-data/test/tokens.json";
import { Colors, Sizes } from './TokenPage';

const meta = {
  title: "test/디자인 토큰",
  parameters: { controls: { disable: true }, docs: { description: { component: 'Figma에서 동기화한 값입니다. Figma에서 고친 뒤 동기화하면 바뀝니다.' } } },
} satisfies Meta;
export default meta;

export const ColorsStory: StoryObj = { name: '색상', render: () => <Colors tokens={tokens} /> };
export const SizesStory: StoryObj = { name: '간격과 반경', render: () => <Sizes tokens={tokens} /> };
