import type { StorybookConfig } from '@storybook/react-vite';
import tailwindcss from '@tailwindcss/vite';
import { registerFigmaSync } from './figma-sync/server.ts';
import { registerReactLibrary } from './react-library/server.ts';

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: async (_entries, { configType }) => ['../stories/**/*.stories.tsx', '../stories/**/*.mdx', '../examples/**/*.stories.tsx',
    // Only for tests: every named behavior, made by pnpm examples and hidden from the sidebar.
    '../generated/examples/**/*.stories.tsx',
    // Edits files, so it is not published.
    ...(configType === 'PRODUCTION' ? [] : ['./react-library/*.stories.tsx'])],
  addons: ['@storybook/addon-docs', '@storybook/addon-vitest'],
  viteFinal: (vite) => ({ ...vite, plugins: [...(vite.plugins ?? []), tailwindcss()] }),
  experimental_serverChannel: async (channel) => {
    registerFigmaSync(channel);
    registerReactLibrary(channel);
    return channel;
  },
};

export default config;
