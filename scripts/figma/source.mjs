import { reactName } from '../component-names.mjs';
import { visibilityInteractions } from './interactions.mjs';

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

function semanticPlay(node) {
  switch (node.name) {
    case 'TextInput/Default':
      return `    const input = within(canvasElement).getByRole('textbox');\n    await userEvent.type(input, 'Sprout');\n    await expect(input).toHaveValue('Sprout');\n    await userEvent.clear(input);\n    input.blur();`;
    case 'Checkbox/Default':
      return `    const checkbox = within(canvasElement).getByRole('checkbox');\n    await userEvent.click(checkbox);\n    await expect(checkbox).toBeChecked();\n    await userEvent.click(checkbox);\n    checkbox.blur();`;
    case 'Select/Native': {
      const value = node.children?.find((child) => child.name === 'Options')?.children?.[0]?.characters?.trim();
      return value ? `    const select = within(canvasElement).getByRole('combobox') as HTMLSelectElement;\n    await userEvent.selectOptions(select, ${JSON.stringify(value)});\n    await expect(select).toHaveValue(${JSON.stringify(value)});\n    select.value = '';\n    select.blur();` : '';
    }
    case 'Details/Default':
      return `    const details = canvasElement.querySelector('details');\n    const summary = within(canvasElement).getByText(${JSON.stringify(node.children?.find((child) => child.name === 'Summary')?.characters?.trim() ?? '')});\n    await userEvent.click(summary);\n    await expect(details).toHaveAttribute('open');\n    await userEvent.click(summary);\n    summary.blur();`;
    case 'Select/Dropdown': {
      const values = node.children.find((child) => child.name === 'Options').children
        .map((option) => option.children.find((child) => child.name === 'Label').characters.trim());
      const shows = (index) => `    await expect(trigger).toHaveTextContent(${JSON.stringify(values[index % values.length])});`;
      return [
        "    const trigger = within(canvasElement).getByRole('combobox');",
        '    trigger.focus();',
        "    await userEvent.keyboard('{ArrowDown}{Enter}');",
        shows(0),
        '    await userEvent.click(trigger);',
        "    await userEvent.keyboard('{ArrowDown}{Escape}{ArrowDown}{Enter}');",
        shows(1),
        '    await userEvent.click(trigger);',
        "    await expect(trigger).toHaveAttribute('aria-expanded', 'true');",
        '    await userEvent.click(canvasElement);',
        "    await expect(trigger).toHaveAttribute('aria-expanded', 'false');",
        '    await userEvent.click(trigger);',
        `    await userEvent.click(within(canvasElement).getByRole('option', { name: ${JSON.stringify(values[0])} }));`,
        shows(0),
        "    await expect(trigger).toHaveAttribute('aria-expanded', 'false');",
        '    trigger.blur();',
      ].join('\n');
    }
    case 'RadioGroup/Default':
      return [
        "    const radios = within(within(canvasElement).getByRole('group')).getAllByRole('radio') as HTMLInputElement[];",
        '    for (const radio of radios) {',
        '      await userEvent.click(radio);',
        '      await expect(radios.filter((item) => item.checked)).toEqual([radio]);',
        '    }',
        '    radios.forEach((radio) => { radio.checked = false; radio.blur(); });',
      ].join('\n');
    default:
      return /^Button(?:$|\/)/.test(node.name) ? "    const button = within(canvasElement).getByRole('button');\n    await expect(button).toBeVisible();\n    await userEvent.click(button);\n    button.blur();" : '';
  }
}

/** The callback that a control reports changes through, checked in its story. */
export function callback(node) {
  if (['RadioGroup/Default', 'Select/Dropdown'].includes(node.name)) return 'onValueChange';
  if (['TextInput/Default', 'Checkbox/Default', 'Select/Native'].includes(node.name)) return 'onChange';
  return /^Button(?:$|\/)/.test(node.name) ? 'onClick' : null;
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

export function storySource({ entries, page, projectName, fileKey }) {
  const node = entries[0].node;
  const title = [
    titleSegment(projectName),
    titleSegment(page.name),
    ...node.name.split('/').map(titleSegment),
  ].join('/');
  const original = entries.find((entry) => entry.node.type !== 'INSTANCE');
  const component = (original ?? entries[0]).name;
  const sourceUrl = original ? `https://www.figma.com/design/${fileKey}/?node-id=${original.node.id.replace(':', '-')}` : null;
  const imports = entries.map(({ name }) => `import { ${name} } from './${name}';`).join('\n');
  const targets = new Map();
  function collectTargets(current) {
    const variableId = current.boundVariables?.visible?.id;
    if (variableId) targets.set(variableId, [...(targets.get(variableId) ?? []), current.id]);
    for (const child of current.children ?? []) collectTargets(child);
  }
  if (original) collectTargets(original.node);
  const clicks = original && !['Select/Dropdown', 'RadioGroup/Default'].includes(original.node.name)
    ? visibilityInteractions(original.node).clicks : new Map();
  const selector = (id) => `[data-figma-node-id=${JSON.stringify(id)}]`;
  const visibilityChecks = [...clicks].flatMap(([nodeId, actions], index) => [
    `    const button${index} = canvasElement.querySelector<HTMLButtonElement>(${JSON.stringify(selector(nodeId))});`,
    `    if (!button${index}) throw new Error(${JSON.stringify(`Missing Figma action node ${nodeId}`)});`,
    `    await userEvent.click(button${index});`,
    ...actions.flatMap(({ variableId, value }) => (targets.get(variableId) ?? []).map((targetId) =>
      `    await expect(canvasElement.querySelector(${JSON.stringify(selector(targetId))}))${value ? '.not' : ''}.toBeNull();`)),
  ]).join('\n');
  const spy = original && callback(original.node);
  const checks = original ? [
    semanticPlay(original.node),
    spy ? `    await expect(args.${spy}).toHaveBeenCalled();` : '',
    visibilityChecks,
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
    return [
      checks
        ? `export const Original: Story = {\n${spy ? `  args: { ${spy}: fn() },\n` : ''}  play: async ({ ${spy ? 'args, ' : ''}canvasElement }) => {\n${checks}\n  },\n};`
        : 'export const Original: Story = {};',
      // The component itself with the instance's changes as props.
      ...instances.map((instance) => instanceStory(instance.node, `args: ${JSON.stringify(instance.props)}`)),
    ];
  }).join('\n\n');
  return `import type { Meta, StoryObj } from '@storybook/react-vite';
${checks ? `import { expect, ${spy ? 'fn, ' : ''}userEvent, within } from 'storybook/test';\n` : ''}
${imports}

const meta = {
  title: ${JSON.stringify(title)},
  component: ${component},
  parameters: { docs: { description: { component: ${JSON.stringify(sourceUrl ? `Figma source: ${sourceUrl}` : 'Figma instance') } } } },
} satisfies Meta<typeof ${component}>;
export default meta;
type Story = StoryObj<typeof meta>;

${stories}
`;
}
