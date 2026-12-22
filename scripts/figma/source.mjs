import { reactName } from '../component-names.mjs';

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

export function storyOutputs(groups) {
  const outputs = groups.map(({ page, entries }) => ({
    page,
    entries,
    file: `${page.id.replace(':', '-')}-${reactName(entries[0].node.name)}.stories.tsx`,
  }));
  if (new Set(outputs.map(({ file }) => file)).size !== outputs.length) {
    throw new Error('Different Figma component names would overwrite the same Storybook story file');
  }
  return outputs;
}

export function storySource({ entries, page, projectName, fileName, fileKey }) {
  const node = entries[0].node;
  const title = [
    titleSegment(projectName),
    `${titleSegment(fileName)} (${fileKey})`,
    `${titleSegment(page.name)} (${page.id.replace(':', '-')})`,
    ...node.name.split('/').map(titleSegment),
  ].join('/');
  const original = entries.find((entry) => entry.node.type !== 'INSTANCE');
  const component = original?.name ?? entries[0].reuseName ?? entries[0].name;
  const sourceUrl = original ? `https://www.figma.com/design/${fileKey}/?node-id=${original.node.id.replace(':', '-')}` : null;
  const imports = [...new Set(entries.map(({ name, reuseName }) => reuseName ?? name))]
    .map((name) => `import { ${name} } from './${name}';`).join('\n');
  const stories = entries.map(({ node: item, name, reuseName }) => {
    if (item.type !== 'INSTANCE') return 'export const Original: Story = {};';
    const suffix = item.id.replace(/[^A-Za-z0-9]/g, '');
    const instanceUrl = `https://www.figma.com/design/${fileKey}/?node-id=${item.id.replace(':', '-')}`;
    const fields = [...new Set((item.overrides ?? []).flatMap((override) => override.overriddenFields ?? []))];
    const description = `Figma instance: ${instanceUrl}. Source component: ${item.componentId}. Overridden fields: ${fields.join(', ') || 'none'}.${reuseName ? ' Reuses the source React component.' : ''}`;
    return `export const Instance${suffix}: Story = {
  name: ${JSON.stringify(`Instance ${item.id.replace(':', '-')}`)},
  render: () => <${reuseName ?? name} />,
  parameters: { docs: { description: { story: ${JSON.stringify(description)} } } },
};`;
  }).join('\n\n');
  return `import type { Meta, StoryObj } from '@storybook/react-vite';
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
