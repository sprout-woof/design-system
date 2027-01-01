import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buttonStates, buttonWithStates, frame, pageOf, solid, text } from './fixtures/behaviors.mjs';
import { convertNode } from '../scripts/figma/render/react.mjs';
import { findComponents } from '../scripts/figma/source/nodes.mjs';
import { collectStates } from '../scripts/figma/source/states.mjs';
import { syncFigma } from '../scripts/figma/sync.mjs';

const [red, blue] = [solid(1, 0, 0), solid(0, 0, 1)];
const componentsOf = (...nodes) => findComponents(collectStates({ id: '0:0', type: 'DOCUMENT', children: [pageOf(nodes)] }));
const convertAll = (...nodes) => componentsOf(...nodes).map((node) => convertNode(node));

async function sync(t, ...nodes) {
  const root = await mkdtemp(join(tmpdir(), 'figma-states-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const payload = { document: { id: '0:0', name: 'Document', type: 'DOCUMENT', children: [pageOf(nodes)] } };
  const [result] = await syncFigma({ root, out: 'out', sources: [{ fileKey: 'file', payload, metadata: { name: 'test', folder_name: 'Sample' } }] });
  return { ...result, read: (file) => readFile(join(root, 'out/Sample/file/Feedback', file), 'utf8') };
}

test('moves state instances into their component, also out of a section', () => {
  const nodes = componentsOf({ id: '1:1', name: 'Button', type: 'SECTION', children: buttonStates() });
  assert.deepEqual(nodes.map(({ id, name, states }) => [id, name, states.map(({ state, node }) => [state, node.id])]),
    [['90:1', 'Button/Green', [['hover', '90:4'], ['click', '90:3'], ['disabled', '90:2']]], ['91:1', 'Button/Outline', [['disabled', '91:2']]]]);
});

test('turns states into CSS, whatever their order in Figma', () => {
  const [green, outline] = convertAll(...buttonStates());
  assert.match(green.css, /@media \(hover: hover\) \{\n  \.figma-button-green:hover:not\(:disabled\) \{\n    background-color: #[0-9A-F]{6};\n  \}\n\}\n\n\.figma-button-green:active:not\(:disabled\) \{/);
  assert.match(green.css, /:disabled \{\n  background-color: #F0FAF0;\n  color: #999999;\n  cursor: not-allowed;\n\}\n$/);
  // A fill that the disabled state does not have is undone.
  assert.match(outline.css, /:disabled \{[^}]*background-color: transparent;/);
  assert.doesNotMatch(outline.css, /:hover|:active/);
});

test('styles a nested layer in a state', () => {
  const two = (id, name, color, rest) => frame(id, name, [text(`${id}1`, 'Title', 'A'), text(`${id}2`, 'Count', '1', { fills: [color] })], rest);
  const [{ css }] = convertAll(two('9:1', 'Button/Two', red, { type: 'COMPONENT' }), two('9:2', 'hover', blue, { type: 'INSTANCE', componentId: '9:1' }));
  assert.match(css, /\.figma-button-two:hover:not\(:disabled\) \.figma-button-two-2 \{\n    color: #0000FF;/);
});

test('explains what to fix in Figma', () => {
  const looks = [[null, red, blue], ['Hover', blue, red]];
  assert.throws(() => convertAll(...buttonWithStates('90', 'Button/Red', [...looks, ['Hover', red, red]])), /Hover 인스턴스가 2개입니다\(90:2, 90:3\)/);
  assert.throws(() => convertAll(...buttonWithStates('90', 'Card/Red', looks)), /아직 이름이 Button으로 시작하는 컴포넌트만/);
  const extra = buttonWithStates('90', 'Button/Red', looks);
  extra[1].children.push(text('90:29', 'Extra', 'x'));
  assert.throws(() => convertAll(...extra), /Hover \(90:2\): 레이어 구조가 메인 컴포넌트와 다릅니다/);
  const [main] = buttonWithStates('90', 'State=Default', looks);
  assert.throws(() => convertAll({ id: '9:0', name: 'Button', type: 'COMPONENT_SET', children: [main] }), /컴포넌트 세트는 변환하지 않습니다/);
});

test('a broken button does not stop the others', async (t) => {
  const nodes = buttonStates();
  const { failures, read } = await sync(t, ...nodes, { ...nodes[5], id: '91:3' });
  assert.deepEqual(failures.map(({ node }) => node.name), ['Button/Outline']);
  assert.match(await read('index.ts'), /^export \{ ButtonGreen, type ButtonGreenProps \}[^\n]*\n$/);
});

test('states become no stories or components of their own, other instances still do', async (t) => {
  const { failures, read } = await sync(t, ...buttonStates(), { ...buttonStates()[3], id: '92:1', name: 'Button/Green' });
  assert.deepEqual(failures, []);
  const manifest = JSON.parse(await read('manifest.json'));
  assert.deepEqual(manifest.map(({ original_id, instances = [] }) => [original_id, instances.map((item) => item.original_id)]), [['90:1', ['92:1']], ['91:1', []]]);
  const story = await read('ButtonGreen.stories.tsx');
  assert.match(story, /export const Disabled: Story/);
  assert.match(story, /`Hover`, `Click`, `Disabled`/);
});

test('a layer named after a state inside a component stays there', async (t) => {
  const inner = { ...buttonStates()[3], id: '93:2' };
  const { failures, read } = await sync(t, ...buttonStates().slice(0, 1), frame('93:1', 'Card/Default', [inner], { type: 'COMPONENT' }));
  assert.deepEqual(failures, []);
  assert.match(await read('CardDefault.tsx'), /import \{ ButtonGreen \} from '\.\/ButtonGreen'/);
  assert.doesNotMatch(await read('ButtonGreen.css'), /:hover/);
});
