import type { CSSProperties } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ButtonPrimary } from '../examples/variable-button/ButtonPrimary';
import instances from '../design-data/instance-examples.json';
import tokens from '../design-data/tokens.json';

const instance = instances.instances[0];
const background = tokens.color[instance.overrides.backgroundToken as keyof typeof tokens.color].$value;
const suffix = instance.original_id.replace(':', '-');

const meta = {
  title: 'Sample/Actions/Button/Primary',
  component: ButtonPrimary,
  parameters: {
    docs: {
      description: {
        component: '[Figma 원본 Button/Primary](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-5) 노드 2:5에서 생성했습니다.',
      },
    },
  },
} satisfies Meta<typeof ButtonPrimary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Original: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Button' })).toBeVisible();
  },
};

export const Instance: Story = {
  // Storybook's static index requires a literal display name; #6 will generate it from the node ID.
  name: 'Instance 29-17',
  render: () => (
    <div style={{ '--sprout-color-primary': background } as CSSProperties}>
      <ButtonPrimary />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story: `배경색만 바꾼 [Figma 인스턴스](${instance.source_url})입니다. suffix ${suffix}는 노드 ID에서 자동 생성됩니다. 현재 JSON은 수동 스냅샷입니다.`,
      },
    },
  },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Button' });
    await expect(button).toBeVisible();
    await expect(button).toHaveStyle({ backgroundColor: 'rgb(15, 118, 110)' });
  },
};
