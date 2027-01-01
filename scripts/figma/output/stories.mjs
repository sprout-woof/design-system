import { reactName } from '../source/names.mjs';
import { componentDocs } from './docs.mjs';
import { behaviorOf, behaviorStory } from '../components/behaviors/index.mjs';
import { controlFor } from '../components/controls/index.mjs';
import { visibilityInteractions } from '../render/interactions.mjs';
import { visibleTree } from '../source/nodes.mjs';

function containsNode(node, id) {
  return node?.id === id || (node?.children ?? []).some((child) => containsNode(child, id));
}

export function pageForNode(payload, nodeId) {
  const page = payload.document?.children?.find((child) => child.type === 'CANVAS' && containsNode(child, nodeId));
  if (!page) throw new Error(`Cannot find the page containing Figma node ${nodeId}`);
  return { id: page.id, name: page.name };
}

function titleSegment(value) {
  return String(value).replaceAll('/', '／').trim();
}

const isButton = (name) => /^Button(?:$|\/)/.test(name);
const BUTTON_PLAY = "    const button = within(canvasElement).getByRole('button');\n    await expect(button).toBeVisible();\n    await userEvent.click(button);\n    button.blur();";

/** What a story does to check a component without a named behavior. */
const playFor = (node) => controlFor(node.name)?.play(node) ?? (isButton(node.name) ? BUTTON_PLAY : '');

/** The callbacks through which a component reports what the user does. inner holds the events that convertNode passes on. */
export function componentEvents(node, inner = []) {
  const own = behaviorOf(node)?.events ?? controlFor(node.name)?.events ?? (isButton(node.name) ? ['onClick'] : []);
  return [...own, ...inner.flatMap(({ name }) => name ?? [])];
}

/** Use the buttons and text inputs inside a component one by one. Others need steps of their own, so then nothing is checked. */
function innerPlay(events) {
  const roles = events.map(({ component, event }) => event === 'onClick' ? 'button' : component === 'TextInput/Default' ? 'textbox' : null);
  if (roles.includes(null)) return '';
  return events.map(({ name }, index) => {
    if (!name) return '';
    const role = roles[index];
    const element = `within(canvasElement).getAllByRole('${role}')[${roles.slice(0, index).filter((other) => other === role).length}]`;
    return `    await userEvent.${role === 'button' ? `click(${element}` : `type(${element}, 'Sprout'`});\n    await expect(args.${name}).toHaveBeenCalled();`;
  }).filter(Boolean).join('\n');
}

export function storyOutputs(groups) {
  const outputs = groups.map(({ page, directory, entries }) => ({
    page,
    entries,
    file: `${directory}/${reactName(entries[0].node.name)}.stories.tsx`,
  }));
  if (new Set(outputs.map(({ file }) => file)).size !== outputs.length) {
    throw new Error('Different Figma component names would overwrite the same Storybook story file');
  }
  return outputs;
}

const storyTitle = ({ node, page, projectName }) => [projectName, page.name, ...node.name.split('/')].map(titleSegment).join('/');

/** The ID that Storybook gives to a title. */
export const storyId = (story) => storyTitle(story).toLowerCase().replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:",.<>{}[\]\\/]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

/** find(id) finds the node and page of a component inside, and importPath is where the package exports this page. */
export function storySource({ entries, page, projectName, fileKey, find = () => null, importPath = null }) {
  const node = entries[0].node;
  const title = storyTitle({ node, page, projectName });
  const original = entries.find((entry) => entry.node.type !== 'INSTANCE');
  const component = (original ?? entries[0]).name;
  const behavior = original && behaviorStory(original.node, component);
  const sourceUrl = original ? `https://www.figma.com/design/${fileKey}/?node-id=${original.node.id.replace(':', '-')}` : null;
  const docs = original && componentDocs({
    node: original.node, name: original.name, props: original.props, events: componentEvents(original.node, original.events), inner: original.events, importPath,
    nameOf: (id) => find(id)?.node.name,
    used: (original.uses ?? []).flatMap((id) => find(id) ?? []).map((item) => ({ name: item.node.name, id: storyId({ ...item, projectName }) })),
  });
  // The Figma texts as args, so that people can change them in Controls.
  const texts = Object.entries(original?.props ?? {});
  const args = [...texts.map(([prop, value]) => `${prop}: ${JSON.stringify(value)}`), ...(behavior?.args ? [behavior.args] : [])].join(', ');
  const controls = texts.map(([prop, value]) => `${prop}: { control: '${Array.isArray(value) ? 'object' : 'text'}' }`).join(', ');
  const imports = entries.map(({ name }) => `import { ${name} } from './${name}';`).join('\n');
  const targets = new Map();
  function collectTargets(current) {
    const variableId = current.boundVariables?.visible?.id;
    if (variableId) targets.set(variableId, [...(targets.get(variableId) ?? []), current.id]);
    for (const child of current.children ?? []) collectTargets(child);
  }
  if (original) collectTargets(visibleTree(original.node));
  const clicks = original && !behavior && !controlFor(original.node.name)
    ? visibilityInteractions(visibleTree(original.node)).clicks : new Map();
  const selector = (id) => `[data-figma-node-id=${JSON.stringify(id)}]`;
  const visibilityChecks = [...clicks].flatMap(([nodeId, actions], index) => [
    `    const button${index} = canvasElement.querySelector<HTMLButtonElement>(${JSON.stringify(selector(nodeId))});`,
    `    if (!button${index}) throw new Error(${JSON.stringify(`Missing Figma action node ${nodeId}`)});`,
    `    await userEvent.click(button${index});`,
    ...actions.flatMap(({ variableId, value }) => (targets.get(variableId) ?? []).map((targetId) =>
      `    await expect(canvasElement.querySelector(${JSON.stringify(selector(targetId))}))${value ? '.not' : ''}.toBeNull();`)),
  ]).join('\n');
  const inner = original && !behavior ? original.events ?? [] : [];
  const spy = original && !behavior && componentEvents(original.node)[0];
  const spies = original && !behavior ? componentEvents(original.node, inner) : [];
  const checks = behavior ? behavior.play : original ? [
    playFor(original.node),
    spy ? `    await expect(args.${spy}).toHaveBeenCalled();` : '',
    visibilityChecks,
    clicks.size ? '' : innerPlay(inner),
  ].filter(Boolean).join('\n') : '';
  const instanceStory = (item, content) => {
    const instanceUrl = `https://www.figma.com/design/${fileKey}/?node-id=${item.id.replace(':', '-')}`;
    const fields = [...new Set((item.overrides ?? []).flatMap((override) => override.overriddenFields ?? []))];
    const description = `Figma instance: ${instanceUrl}. Source component: ${item.componentId}. Overridden fields: ${fields.join(', ') || 'none'}.`;
    return `export const Instance${item.id.replace(/[^A-Za-z0-9]/g, '')}: Story = {
  name: ${JSON.stringify(`Instance ${item.id.replace(':', '-')}`)},
  ${content},
  parameters: { docs: { description: { story: ${JSON.stringify(description)} } } },
};`;
  };
  const stories = entries.flatMap(({ node: item, name, instances = [] }) => {
    if (item.type === 'INSTANCE') return [instanceStory(item, `render: () => <${name} />`)];
    const disabled = item.states?.some(({ state }) => state === 'disabled');
    return [
      checks || spies.length
        ? `export const Original: Story = {\n${spies.length ? `  args: { ${spies.map((name) => `${name}: fn()`).join(', ')} },\n` : ''}${!checks ? '};' : `  play: async ({ ${/\bargs\./.test(checks) ? 'args, ' : ''}${/\bcanvasElement\b/.test(checks) ? 'canvasElement' : ''} }) => {\n${checks}\n  },\n};`}`
        : 'export const Original: Story = {};',
      ...(disabled ? ["export const Disabled: Story = {\n  args: { disabled: true },\n  play: async ({ canvasElement }) => {\n    await expect(within(canvasElement).getByRole('button')).toBeDisabled();\n  },\n};"] : []),
      // The component itself with the instance's changes as props.
      ...instances.map((instance) => instanceStory(instance.node, `args: ${JSON.stringify(instance.props)}`)),
    ];
  }).join('\n\n') + (behavior?.extra ?? '');
  const used = ['expect', 'fn', 'userEvent', 'waitFor', 'within'].filter((name) => new RegExp(`\\b${name}\\(|\\b${name}\\.`).test(`${checks}${stories}${behavior?.args ?? ''}`));
  return `import type { Meta, StoryObj } from '@storybook/react-vite';
${behavior?.imports ?? ''}${used.length ? `import { ${used.join(', ')} } from 'storybook/test';\n` : ''}
${imports}

const meta = {
  title: ${JSON.stringify(title)},
  component: ${component},
${args ? `  args: { ${args} },\n` : ''}${controls ? `  argTypes: { ${controls} },\n` : ''}${behavior?.render ?? ''}  parameters: {
    docs: { canvas: { sourceState: 'none' }, description: { component: ${JSON.stringify(docs ? `${docs.summary}\n\n[Figma에서 열기](${sourceUrl})` : 'Figma instance')} } },${docs ? `
    guide: ${JSON.stringify(docs.guide, null, 2).replaceAll('\n', '\n    ')},` : ''}
  },
} satisfies Meta<typeof ${component}>;
export default meta;
type Story = StoryObj<typeof meta>;

${stories}
`;
}
