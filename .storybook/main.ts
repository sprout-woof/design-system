import type { StorybookConfig } from '@storybook/react-vite';
import { registerFigmaSync } from './figma-sync/server.ts';

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../stories/**/*.stories.tsx', '../stories/**/*.mdx', '../examples/**/*.stories.tsx',
    // The project React: components that are not in Figma yet, made by pnpm examples.
    '../generated/examples/**/*.stories.tsx'],
  addons: ['@storybook/addon-docs', '@storybook/addon-vitest'],
  experimental_serverChannel: async (channel) => {
    registerFigmaSync(channel);
    return channel;
  },
};

export default config;
