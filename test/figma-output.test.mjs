import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pageDirectory, writePages } from '../scripts/figma/output/files.mjs';
import { findComponents } from '../scripts/figma/source/nodes.mjs';
import { convertNode } from '../scripts/figma/render/react.mjs';

const box = { x: 0, y: 0, width: 100, height: 40 };
const button = (id, name = 'Button/Primary', label = 'Go', rest = {}) => ({
  id, name, type: 'COMPONENT', absoluteBoundingBox: box, ...rest,
  children: [{ id: `${id}0`, name: 'Label', type: 'TEXT', characters: label, absoluteBoundingBox: box }],
});
const instance = (id, componentId, label = 'Go') => button(id, 'Button/Primary', label, { type: 'INSTANCE', componentId });
// A nested layer that props cannot change, so this instance becomes its own component.
const nested = (id, componentId, size) => {
  const node = instance(id, componentId);
  node.children[0].absoluteBoundingBox = { ...box, width: size };
  return node;
};
const page = (id, name, children) => ({ id, name, type: 'CANVAS', children });

async function sandbox(t) {
  const out = await mkdtemp(join(tmpdir(), 'figma-output-'));
  t.after(() => rm(out, { recursive: true, force: true }));
  const root = join(out, 'Sample/file123');
  await mkdir(root, { recursive: true });
  // Convert the given pages out of the whole document, like a page URL; omit ids for the full file.
  const convert = (pages, ids, nodeIds, project = 'Sample') => {
    const selected = pages.filter(({ id }) => !ids || ids.includes(id)).flatMap(findComponents)
      .filter(({ id }) => !nodeIds || nodeIds.includes(id));
    return writePages({
      out,
      payload: { document: { type: 'DOCUMENT', children: pages } },
      results: selected.map((node) => ({ node, ...convertNode(node, new Map(), false, 'file123') })),
      variables: new Map(), tokensCss: ':root {}\n', fileKey: 'file123', fileName: 'test', projectName: project,
      completePages: nodeIds ? new Set() : ids ? new Set(ids) : 'all',
    });
  };
  const read = (file) => readFile(join(root, file), 'utf8');
  const exists = (file) => access(join(root, file)).then(() => true, () => false);
  return { out, root, convert, read, exists };
}

test('keeps equal component names on different pages apart', async (t) => {
  const { convert, read } = await sandbox(t);
  const pages = [page('0:1', 'Actions', [button('2:5', 'Button/Primary', 'A')]), page('5:1', 'Marketing', [button('6:1', 'ButtonPrimary', 'B')])];
  await convert(pages, ['0:1']);
  await convert(pages, ['5:1']);
  assert.match(await read('Actions/ButtonPrimary.tsx'), /children = "A"/);
  assert.match(await read('Marketing/ButtonPrimary.tsx'), /children = "B"/);
  assert.equal(await read('Actions/index.ts'), "export { ButtonPrimary, type ButtonPrimaryProps } from './ButtonPrimary.js';\n");
  assert.match(await read('Actions/ButtonPrimary.stories.tsx'), /from '\.\/ButtonPrimary'/);
  assert.match(await read('Actions/ButtonPrimary.css'), /@import '\.\.\/\.\.\/tokens\.css';\n\n\.figma-sample__actions__button-primary \{/);
  assert.match(await read('Actions/ButtonPrimary.tsx'), /className=\{"figma-sample__actions__button-primary" \+/);
  assert.match(await read('Marketing/ButtonPrimary.css'), /\.figma-sample__marketing__button-primary \{/);
  await convert(pages);
  assert.match(await read('Actions/ButtonPrimary.tsx'), /children = "A"/);
});

test('skips instances that match their component, on the same page and on others', async (t) => {
  const { convert, read, root } = await sandbox(t);
  const pages = [
    page('0:1', 'Actions', [button('2:5'), instance('2:9', '2:5')]),
    page('5:1', 'Marketing', [instance('6:1', '2:5')]),
    page('7:1', 'Campaign', [instance('8:1', '2:5'), nested('8:2', '2:5', 50)]),
  ];
  const ids = async (name) => JSON.parse(await read(`${name}/manifest.json`)).map((entry) => entry.original_id);
  await convert(pages);
  assert.deepEqual((await readdir(root)).sort(), ['Actions', 'Campaign']);
  assert.deepEqual(await ids('Actions'), ['2:5']);
  assert.deepEqual(await ids('Campaign'), ['8:2']);
  assert.doesNotMatch(await read('Actions/ButtonPrimary.stories.tsx'), /Instance/);
  // One page alone still finds the component on another page.
  await convert(pages, ['5:1']);
  assert.deepEqual((await readdir(root)).sort(), ['Actions', 'Campaign']);
});

test('generates equal overrides once in the file, whichever part is converted', async (t) => {
  const { convert, read, root, exists } = await sandbox(t);
  const pages = [
    page('5:1', 'Marketing', [instance('6:0', '2:5'), nested('6:1', '2:5', 50)]),
    page('0:1', 'Actions', [button('2:5'), nested('2:9', '2:5', 50), nested('2:10', '2:5', 60)]),
    page('7:1', 'Campaign', [nested('8:1', '2:5', 50)]),
  ];
  await convert(pages);
  assert.deepEqual((await readdir(root)).sort(), ['Actions', 'Marketing']);
  assert.deepEqual(JSON.parse(await read('Marketing/manifest.json')).map((entry) => entry.original_id), ['6:1']);
  assert.deepEqual(JSON.parse(await read('Actions/manifest.json')).map((entry) => entry.original_id), ['2:5', '2:10']);
  await convert(pages, ['7:1']);
  assert.equal(await exists('Campaign'), false);
  // Without the first instance, the next equal one is generated.
  pages[0].children.pop();
  await convert(pages);
  assert.equal(await exists('Marketing'), false);
  assert.equal(await exists('Actions/ButtonPrimaryInstance29.tsx'), true);
});

test('shows an instance that props can express with its component, wherever it is placed', async (t) => {
  const { convert, read, root } = await sandbox(t);
  const source = { ...button('2:5'), cornerRadius: 12, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 1 } }] };
  const changed = { ...instance('6:1', '2:5', 'Buy'), cornerRadius: 4, fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }] };
  const square = { ...instance('6:2', '2:5'), fills: source.fills };
  const pages = [page('5:1', 'Marketing', [changed, square]), page('0:1', 'Actions', [source])];
  await convert(pages);
  assert.deepEqual(await readdir(root), ['Actions']);
  const [entry] = JSON.parse(await read('Actions/manifest.json'));
  assert.deepEqual(entry.instances.map(({ original_id, props }) => [original_id, props.children, props.style.borderRadius, Boolean(props.style.backgroundColor)]),
    [['6:1', 'Buy', '4px', true], ['6:2', undefined, '0', false]]);
  assert.match(await read('Actions/ButtonPrimary.stories.tsx'), /export const Instance61: Story = \{\n  name: "Instance 6-1",\n  args: \{"children":"Buy","style":/);
  // The component's page alone still shows the instances on other pages.
  const story = await read('Actions/ButtonPrimary.stories.tsx');
  await convert(pages, ['0:1']);
  assert.equal(await read('Actions/ButtonPrimary.stories.tsx'), story);
});

test('an unsupported instance on another page does not block a partial conversion', async (t) => {
  const { convert, exists } = await sandbox(t);
  const broken = instance('6:1', '2:5');
  broken.children[0].interactions = [{ trigger: { type: 'ON_HOVER' }, actions: [{ type: 'NODE' }] }];
  const pages = [page('0:1', 'Actions', [button('2:5'), nested('2:9', '2:5', 50)]), page('5:1', 'Marketing', [broken])];
  await convert(pages, ['0:1']);
  assert.equal(await exists('Actions/ButtonPrimaryInstance29.tsx'), true);
  await assert.rejects(async () => convert(pages, ['5:1']));
});

test('removes an instance whose override was reverted', async (t) => {
  const { convert, exists } = await sandbox(t);
  const pages = (size) => [page('0:1', 'Actions', [button('2:5')]), page('5:1', 'Marketing', [nested('6:1', '2:5', size)])];
  await convert(pages(50));
  assert.equal(await exists('Marketing/ButtonPrimaryInstance61.tsx'), true);
  await convert(pages(100), ['5:1'], ['6:1']);
  assert.equal(await exists('Marketing'), false);
  assert.equal(await exists('Actions/ButtonPrimary.tsx'), true);
});

test('a partial conversion cannot drop one instance from a story it does not rewrite', async (t) => {
  const { convert, exists } = await sandbox(t);
  const pages = (size) => [page('0:1', 'Actions', [button('2:5'), nested('2:9', '2:5', size)])];
  await convert(pages(50));
  await assert.rejects(convert(pages(100), ['0:1'], ['2:9']), /overwrite another preview/);
  assert.equal(await exists('Actions/ButtonPrimaryInstance29.tsx'), true);
});

test('rejects unusable and duplicate page names before writing', async (t) => {
  assert.throws(() => pageDirectory({ id: '0:1', name: 'page 1' }), /"page 1" \(0:1\)/);
  assert.throws(() => pageDirectory({ id: '0:1', name: ' ' }), /Invalid Figma page name/);
  assert.throws(() => pageDirectory({ id: '0:1', name: '../Actions' }), /Invalid Figma page name/);
  const { convert, root, read } = await sandbox(t);
  const pages = [page('0:1', 'Actions', [button('2:5', 'Button/Primary', 'A')]), page('5:1', 'Actions', [button('6:1', 'Button/Primary', 'B')])];
  await assert.rejects(convert(pages), /used by pages 0:1 and 5:1/);
  assert.deepEqual(await readdir(root), []);
  await convert(pages, ['0:1']);
  await assert.rejects(convert(pages, ['5:1']), /used by pages 0:1 and 5:1/);
  assert.match(await read('Actions/ButtonPrimary.tsx'), /children = "A"/);
});

test('drops spaces from the page directory but keeps the Figma name in Storybook', async (t) => {
  const { convert, read, root } = await sandbox(t);
  await convert([page('0:1', 'Sample', [button('2:5')]), page('5:1', ' Sample 2 ', [button('6:1')])]);
  assert.deepEqual((await readdir(root)).sort(), ['Sample', 'Sample2']);
  assert.match(await read('Sample2/ButtonPrimary.stories.tsx'), /Sample\/Sample 2\/Button\/Primary/);
  assert.match(await read('Sample2/ButtonPrimary.css'), /\.figma-sample__sample2__button-primary \{/);
  await assert.rejects(convert([page('5:1', 'Sample 2', [button('6:1')]), page('7:1', 'Sample2', [button('8:1')])]), /used by pages 5:1 and 7:1/);
});

test('moves output when a page is renamed and keeps files it did not generate', async (t) => {
  const { convert, exists, root } = await sandbox(t);
  await convert([page('0:1', 'Actions', [button('2:5'), button('2:6', 'Card')])]);
  await assert.rejects(convert([page('0:1', 'Controls', [button('2:5'), button('2:6', 'Card')])], ['0:1'], ['2:5']), /renamed from "Actions" to "Controls"/);
  await writeFile(join(root, 'Actions/notes.md'), 'mine');
  await convert([page('0:1', 'Controls', [button('2:5'), button('2:6', 'Card')])], ['0:1']);
  assert.deepEqual(await readdir(join(root, 'Actions')), ['notes.md']);
  assert.equal(await exists('Controls/Card.stories.tsx'), true);
});

test('cleans up a component that moved to another page', async (t) => {
  const { convert, exists } = await sandbox(t);
  await convert([page('0:1', 'Actions', [button('2:5')])]);
  await convert([page('0:1', 'Actions', []), page('5:1', 'Marketing', [button('2:5')])], ['5:1']);
  assert.equal(await exists('Actions'), false);
  assert.equal(await exists('Marketing/ButtonPrimary.tsx'), true);
});

test('single-node conversion keeps the rest of the page and rejects replacing its preview', async (t) => {
  const { convert, read } = await sandbox(t);
  const pages = [page('0:1', 'Actions', [button('2:5'), button('2:6', 'Card')])];
  await convert(pages);
  await convert(pages, ['0:1'], ['2:5']);
  assert.deepEqual(JSON.parse(await read('Actions/manifest.json')).map((entry) => entry.original_id).sort(), ['2:5', '2:6']);
  const other = [page('0:1', 'Actions', [button('2:5'), button('2:7', 'ButtonPrimary')])];
  await assert.rejects(convert(other, ['0:1'], ['2:7']), /overwrite another preview/);
});

test('stops on output from before page directories', async (t) => {
  const { convert, root } = await sandbox(t);
  await writeFile(join(root, 'manifest.json'), '[]');
  await assert.rejects(convert([page('0:1', 'Actions', [button('2:5')])]), /old layout/);
});

test('follows a renamed Figma project', async (t) => {
  const { convert, out } = await sandbox(t);
  const pages = [page('0:1', 'Actions', [button('2:5')])];
  await convert(pages);
  await assert.rejects(convert(pages, ['0:1'], undefined, 'Shop'), /project of this file was renamed to "Shop"/);
  await convert(pages, undefined, undefined, 'Shop');
  assert.deepEqual(await readdir(out), ['Shop']);
  assert.match(await readFile(join(out, 'Shop/file123/Actions/ButtonPrimary.stories.tsx'), 'utf8'), /title: "Shop\/Actions\/Button\/Primary"/);
});

test('rejects a page name that another file in the project already uses', async (t) => {
  const { convert, out } = await sandbox(t);
  await mkdir(join(out, 'Sample/other/Actions'), { recursive: true });
  await writeFile(join(out, 'Sample/other/Actions/manifest.json'), '[]');
  await assert.rejects(convert([page('0:1', 'Actions', [button('2:5')])]), /also used by file other/);
});
