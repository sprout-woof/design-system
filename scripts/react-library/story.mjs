import { docsUrl } from './registry.mjs';

// What an example expects its app to provide when it uses the component.
const PROVIDERS = {
  // On the page itself, because the preview box in Docs would cut the toast off.
  sonner: { name: 'Toaster', wrap: (story) => `<>${story}{createPortal(<Toaster duration={Infinity} />, document.body)}</>`, setup: "import { createPortal } from 'react-dom';\n" },
  tooltip: { name: 'TooltipProvider', wrap: (story) => `<TooltipProvider>${story}</TooltipProvider>` },
};

// Hidden until a button is pressed, so the story opens it. The toast then stays until it is swiped away.
const OPENED = ['alert-dialog', 'dialog', 'drawer', 'sheet', 'sonner'];

export const pascal = (name) => name.replace(/(?:^|-)([a-z0-9])/g, (_, letter) => letter.toUpperCase());

/** The original of a component, which only the stories of the projects show. used: names of every component its example needs. */
export function story(name, used) {
  const providers = Object.keys(PROVIDERS).filter((provider) => used.has(provider));
  const element = providers.reduce((inner, provider) => PROVIDERS[provider].wrap(inner), '<Demo />');
  return `import type { Meta, StoryObj } from '@storybook/react-vite';
${providers.map((provider) => PROVIDERS[provider].setup ?? '').join('')}import Demo from './demos/${name}';
${OPENED.includes(name) ? "import { open } from './open';\n" : ''}import { withTheme } from './theme';
${providers.map((provider) => `import { ${PROVIDERS[provider].name} } from './ui/${provider}';\n`).join('')}
const meta = {
  title: 'React/${pascal(name)}',
  decorators: [withTheme],
} satisfies Meta;
export default meta;

export const Example: StoryObj = { render: () => ${element}${OPENED.includes(name) ? ', play: open' : ''} };
`;
}

/** A component as one project shows it: the original example with the changes of the project, and its instances. */
export function projectStory(directory, project, name, instances) {
  const component = pascal(name);
  const shared = `render: Example.render${OPENED.includes(name) ? ', play: Example.play' : ''}`;
  return `// Made by scripts/react-library. The changes are in overrides.json and instances/ here, and in ../theme.json.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Example } from '../../../${component}.stories';
import { withProject } from '../../../theme';

const meta = {
  title: ${JSON.stringify(`${project.replaceAll('/', '／').trim()}/React/${component}`)},
  decorators: [withProject(${JSON.stringify(directory)}, '${component}')],
  parameters: { reactProject: ${JSON.stringify(directory)}, docs: { description: { component: 'shadcn/ui: ${docsUrl(name)}' } } },
} satisfies Meta;
export default meta;

export const Original: StoryObj = { ${shared} };
${instances.map(({ id, name: label }) => `export const ${pascal(id)}: StoryObj = { name: ${JSON.stringify(label)}, ${shared}, parameters: { reactInstance: '${id}' } };\n`).join('')}`;
}
