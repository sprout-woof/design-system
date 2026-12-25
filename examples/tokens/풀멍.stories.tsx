// Made by scripts/figma/output/token-stories.mjs. The values are in design-data.
import type { Meta, StoryObj } from '@storybook/react-vite';
import tokens from "../../design-data/풀멍/tokens.json";
import { Colors, Typography } from './TokenPage';

const meta = {
  title: "풀멍/디자인 토큰",
  parameters: { controls: { disable: true }, docs: { description: { component: 'Figma에서 동기화한 값입니다. Figma에서 고친 뒤 동기화하면 바뀝니다.' } } },
} satisfies Meta;
export default meta;

export const ColorsStory: StoryObj = { name: '색상', render: () => <Colors tokens={tokens} /> };
export const TypographyStory: StoryObj = { name: '글꼴', render: () => <Typography tokens={tokens} /> };
