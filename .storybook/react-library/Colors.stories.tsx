import type { Meta, StoryObj } from '@storybook/react-vite';
import { ColorEditor } from './ColorEditor';

/** The page that edits the colors of the React components. Only in the local Storybook, which can write files. */
const meta = {
  title: 'React/Colors',
  tags: ['!dev', '!autodocs', '!manifest'],
  parameters: { layout: 'fullscreen', boundary: false, controls: { disable: true } },
} satisfies Meta;
export default meta;

export const Edit: StoryObj<typeof meta> = { name: '색상 수정', render: () => <ColorEditor /> };
