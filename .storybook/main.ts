import type { StorybookConfig } from '@storybook/react-vite';
import tailwindcss from '@tailwindcss/vite';
import remarkGfm from 'remark-gfm';
import { registerFigmaSync } from './figma-sync/server.ts';
import { registerReactLibrary } from './react-library/server.ts';

/**
 * The first part of a title is the project, as in the sidebar. As a tag it is also in the filter next to the search.
 * The prefix keeps a project such as "test" apart from the tags of Storybook itself.
 */
const withProjectTag: NonNullable<StorybookConfig['experimental_indexers']> = async (indexers) => (indexers ?? []).map((indexer) => ({
  ...indexer,
  createIndex: async (file, options) => (await indexer.createIndex(file, options)).map((entry) => {
    const { title, tags = [], metaTags = [] } = entry;
    if (!title || !/[\\/]examples[\\/]/.test(file) || tags.includes('!dev')) return entry;
    const project = `프로젝트: ${title.split('/')[0]}`;
    // The Docs page takes its tags from metaTags.
    return { ...entry, tags: [...tags, project], metaTags: [...metaTags, project] };
  }),
}));

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../stories/**/*.stories.tsx', '../stories/**/*.mdx', 
    '../examples/figma/**/*.stories.tsx', '../examples/tokens/*.stories.tsx',
    // The stories next to projects/ are the originals that these show.
    '../examples/react/projects/**/*.stories.tsx',
    // Only for tests: every named behavior, made by pnpm examples and hidden from the sidebar.
    '../generated/examples/**/*.stories.tsx'],
  addons: [
    // Tables in the guides.
    { name: '@storybook/addon-docs', options: { mdxPluginOptions: { mdxCompileOptions: { remarkPlugins: [remarkGfm] } } } },
    '@storybook/addon-vitest',
  ],
  viteFinal: (vite) => ({ ...vite, plugins: [...(vite.plugins ?? []), tailwindcss()] }),
  experimental_indexers: withProjectTag,
  experimental_serverChannel: async (channel) => {
    registerFigmaSync(channel);
    registerReactLibrary(channel);
    return channel;
  },
};

export default config;
