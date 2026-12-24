import { reactName } from '../component-names.mjs';
import { behaviorOf } from './behaviors.mjs';
import { visibilityInteractions } from './interactions.mjs';
import { visibleTree } from './nodes.mjs';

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

/** The callbacks through which a component reports what the user does. */
export function componentEvents(node) {
  const behavior = behaviorOf(node);
  if (behavior) return behavior.events;
  if (['RadioGroup/Default', 'Select/Dropdown'].includes(node.name)) return ['onValueChange'];
  if (['TextInput/Default', 'Checkbox/Default', 'Select/Native'].includes(node.name)) return ['onChange'];
  return /^Button(?:$|\/)/.test(node.name) ? ['onClick'] : [];
}

const press = (label) => `within(document.body).getByRole('button', { name: ${JSON.stringify(label)} })`;

/** How the stories of a named behavior open, close, and check it. Each keeps a way to show it again. */
function behaviorStory(node, component) {
  const behavior = behaviorOf(node);
  if (!behavior) return null;
  const shown = visibleTree(node);
  const find = (current, id) => current.id === id ? current : (current.children ?? []).map((child) => find(child, id)).find(Boolean);
  const names = Object.fromEntries([...behavior.buttons.values()].map(({ role, icon, label }) => [role, icon ? icon.label : find(shown, label).characters.trim()]));
  const closing = behavior.closes.map((role) => names[role])[0];
  const others = ['Action', 'Confirm'].filter((role) => names[role]);
  const callOthers = others.flatMap((role) => [`    await userEvent.click(${press(names[role])});`, `    await expect(args.on${role}).toHaveBeenCalled();`]);
  const frame = (content) => `    <div style={{ position: 'relative', transform: 'translateZ(0)', minWidth: 480, minHeight: 120 }}>${content}</div>`;
  if (behavior.kind === 'Tooltip') return {
    imports: '', args: 'children: <button type="button">도움말</button>',
    // Room for the bubble, which is drawn outside its trigger.
    render: `  decorators: [(Story) => <div style={{ padding: '64px 160px' }}><Story /></div>],\n`,
    play: [
      "    const trigger = within(canvasElement).getByRole('button', { name: '도움말' });",
      '    await userEvent.hover(trigger);',
      "    await expect(within(canvasElement).getByRole('tooltip')).toBeVisible();",
      "    await expect(trigger).toHaveAttribute('aria-describedby', within(canvasElement).getByRole('tooltip').id);",
      '    await userEvent.unhover(trigger);',
      "    await expect(within(canvasElement).queryByRole('tooltip')).toBeNull();",
      '    trigger.focus();',
      "    await expect(await within(canvasElement).findByRole('tooltip')).toBeVisible();",
      "    await userEvent.keyboard('{Escape}');",
      "    await expect(within(canvasElement).queryByRole('tooltip')).toBeNull();",
      '    trigger.blur();',
    ].join('\n'), extra: '',
  };
  if (behavior.kind === 'Calendar') {
    const day = (locale, ...parts) => new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(new Date(...parts));
    const { locale } = behavior.calendar;
    return {
      imports: '', args: "defaultValue: '2026-01-15', onValueChange: fn()", render: '',
      play: [
        `    await userEvent.click(${press(day(locale, 2026, 0, 20))});`,
        "    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-01-20');",
        `    await expect(${press(day(locale, 2026, 0, 20))}).toHaveAttribute('aria-pressed', 'true');`,
        "    await userEvent.keyboard('{PageDown}{ArrowDown}{ArrowDown}');",
        `    await expect(${press(day(locale, 2026, 2, 6))}).toHaveFocus();`,
        `    await userEvent.click(${press(names.Previous)});`,
        `    await userEvent.click(${press(names.Previous)});`,
        `    await userEvent.click(${press(day(locale, 2026, 0, 15))});`,
        "    await expect(args.onValueChange).toHaveBeenLastCalledWith('2026-01-15');",
        '    (document.activeElement as HTMLElement).blur();',
      ].join('\n'), extra: '',
    };
  }
  if (behavior.kind === 'Dialog') return {
    imports: "import { useState } from 'react';\n",
    args: behavior.events.map((event) => `${event}: fn()`).join(', '),
    render: `  render: function Render(args) {
    const [open, setOpen] = useState(false);
    return <><button type="button" onClick={() => setOpen(true)}>열어 보기</button><${component} {...args} open={open} onClose={() => { args.onClose?.(); setOpen(false); }} /></>;
  },
`,
    play: [
      `    await userEvent.click(${press('열어 보기')});`,
      "    const dialog = within(canvasElement).getByRole<HTMLDialogElement>('dialog');",
      '    await expect(dialog).toBeVisible();',
      ...callOthers,
      closing ? `    await userEvent.click(${press(closing)});` : "    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));",
      '    await waitFor(() => expect(dialog.open).toBe(false));',
      '    await expect(args.onClose).toHaveBeenCalledTimes(1);',
    ].join('\n'), extra: '',
  };
  const snackbar = behavior.kind === 'Snackbar';
  const element = `{shown ? <${component} {...args} onClose={() => { args.onClose?.(); setShown(false); }} /> : <button type="button" onClick={() => setShown(true)}>다시 보기</button>}`;
  return {
    imports: "import { useState } from 'react';\n",
    // The preview stays open; AutoClose shows the timer.
    args: [...(snackbar ? ['duration: 0'] : []), ...behavior.events.map((event) => `${event}: fn()`)].join(', '),
    render: `  render: function Render(args) {
    const [shown, setShown] = useState(true);
    return (
  ${snackbar ? frame(element) : `    <>${element}</>`}
    );
  },
`,
    play: [
      ...callOthers,
      ...(closing ? [`    await userEvent.click(${press(closing)});`, '    await expect(args.onClose).toHaveBeenCalledTimes(1);', `    await userEvent.click(${press('다시 보기')});`] : []),
      snackbar ? "    await expect(within(canvasElement).getByRole('status')).toBeVisible();" : `    await expect(${press(closing)}).toBeVisible();`,
    ].join('\n'),
    extra: snackbar ? `

export const AutoClose: Story = {
  args: { duration: 300 },
  play: async ({ args, canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('status'));
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect(args.onClose).not.toHaveBeenCalled();
    await userEvent.unhover(within(canvasElement).getByRole('status'));
    await waitFor(() => expect(args.onClose).toHaveBeenCalledTimes(1));
  },
};` : '',
  };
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
  const behavior = original && behaviorStory(original.node, component);
  const sourceUrl = original ? `https://www.figma.com/design/${fileKey}/?node-id=${original.node.id.replace(':', '-')}` : null;
  const imports = entries.map(({ name }) => `import { ${name} } from './${name}';`).join('\n');
  const targets = new Map();
  function collectTargets(current) {
    const variableId = current.boundVariables?.visible?.id;
    if (variableId) targets.set(variableId, [...(targets.get(variableId) ?? []), current.id]);
    for (const child of current.children ?? []) collectTargets(child);
  }
  if (original) collectTargets(visibleTree(original.node));
  const clicks = original && !behavior && !['Select/Dropdown', 'RadioGroup/Default'].includes(original.node.name)
    ? visibilityInteractions(visibleTree(original.node)).clicks : new Map();
  const selector = (id) => `[data-figma-node-id=${JSON.stringify(id)}]`;
  const visibilityChecks = [...clicks].flatMap(([nodeId, actions], index) => [
    `    const button${index} = canvasElement.querySelector<HTMLButtonElement>(${JSON.stringify(selector(nodeId))});`,
    `    if (!button${index}) throw new Error(${JSON.stringify(`Missing Figma action node ${nodeId}`)});`,
    `    await userEvent.click(button${index});`,
    ...actions.flatMap(({ variableId, value }) => (targets.get(variableId) ?? []).map((targetId) =>
      `    await expect(canvasElement.querySelector(${JSON.stringify(selector(targetId))}))${value ? '.not' : ''}.toBeNull();`)),
  ]).join('\n');
  const spy = original && !behavior && componentEvents(original.node)[0];
  const checks = behavior ? behavior.play : original ? [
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
        ? `export const Original: Story = {\n${spy ? `  args: { ${spy}: fn() },\n` : ''}  play: async ({ ${/\bargs\./.test(checks) ? 'args, ' : ''}${/\bcanvasElement\b/.test(checks) ? 'canvasElement' : ''} }) => {\n${checks}\n  },\n};`
        : 'export const Original: Story = {};',
      // The component itself with the instance's changes as props.
      ...instances.map((instance) => instanceStory(instance.node, `args: ${JSON.stringify(instance.props)}`)),
    ];
  }).join('\n\n') + (behavior?.extra ?? '');
  const used = ['expect', 'fn', 'userEvent', 'waitFor', 'within'].filter((name) => new RegExp(`\\b${name}\\(|\\b${name}\\.`).test(`${checks}${stories}${behavior?.args ?? ''}`));
  return `import type { Meta, StoryObj } from '@storybook/react-vite';
${behavior?.imports ?? ''}${checks ? `import { ${used.join(', ')} } from 'storybook/test';\n` : ''}
${imports}

const meta = {
  title: ${JSON.stringify(title)},
  component: ${component},
${behavior ? `  args: { ${behavior.args} },\n${behavior.render}` : ''}  parameters: { docs: { description: { component: ${JSON.stringify(sourceUrl ? `Figma source: ${sourceUrl}` : 'Figma instance') } } } },
} satisfies Meta<typeof ${component}>;
export default meta;
type Story = StoryObj<typeof meta>;

${stories}
`;
}
