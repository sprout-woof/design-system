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

export const Example: StoryObj = { render: () => ${element} };
`;
}

/** The library as one project shows it: the original examples with the colors of the project. */
export function projectStories(directory, name, components) {
  return `// Made by scripts/react-library. The colors are in colors.json.
import type { Meta, StoryObj } from '@storybook/react-vite';
${components.map((component) => `import { Example as ${pascal(component)}Example } from '../../${pascal(component)}.stories';\n`).join('')}import { withProject } from '../../theme';

const meta = {
  title: ${JSON.stringify(`${name.replaceAll('/', '／').trim()}/React`)},
  decorators: [withProject(${JSON.stringify(directory)})],
} satisfies Meta;
export default meta;
type Story = StoryObj;

${components.map((component) => `export const ${pascal(component)}: Story = { render: ${pascal(component)}Example.render };`).join('\n')}
`;
}
