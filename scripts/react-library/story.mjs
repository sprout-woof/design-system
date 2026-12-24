import { docsUrl } from './registry.mjs';

// What an example expects its app to provide when it uses the component.
const PROVIDERS = {
  // On the page itself, because the preview box in Docs would cut the toast off.
  sonner: { name: 'Toaster', wrap: (story) => `<>${story}{createPortal(<Toaster />, document.body)}</>`, setup: "import { createPortal } from 'react-dom';\n" },
  tooltip: { name: 'TooltipProvider', wrap: (story) => `<TooltipProvider>${story}</TooltipProvider>` },
};

export const pascal = (name) => name.replace(/(?:^|-)([a-z0-9])/g, (_, letter) => letter.toUpperCase());

/** The story of a component. used: names of every component its example needs. */
export function story(name, used) {
  const providers = Object.keys(PROVIDERS).filter((provider) => used.has(provider));
  const element = providers.reduce((inner, provider) => PROVIDERS[provider].wrap(inner), '<Demo />');
  return `import type { Meta, StoryObj } from '@storybook/react-vite';
${providers.map((provider) => PROVIDERS[provider].setup ?? '').join('')}import Demo from './demos/${name}';
import { withTheme } from './theme';
${providers.map((provider) => `import { ${PROVIDERS[provider].name} } from './ui/${provider}';\n`).join('')}
const meta = {
  title: 'React/${pascal(name)}',
  decorators: [withTheme],
  parameters: { docs: { description: { component: 'shadcn/ui: ${docsUrl(name)}' } } },
} satisfies Meta;
export default meta;

export const Example: StoryObj<typeof meta> = { render: () => ${element} };
`;
}
