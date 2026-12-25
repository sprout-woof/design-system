import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { convertPayload } from '../scripts/figma/convert.mjs';
import { frame, snackbar, solid, text } from './fixtures/behaviors.mjs';

const blue = solid(0.1, 0.3, 0.9);
const red = solid(0.9, 0.1, 0.1);
const page = (id, name, children) => ({ id, name, type: 'CANVAS', children });
const button = (rest = {}) => frame('1:1', 'Button/Primary', [text('1:2', 'Label', 'Button')], { type: 'COMPONENT', fills: [blue], ...rest });
const input = () => frame('2:1', 'TextInput/Default', [text('2:2', 'Label', '이름'), frame('2:3', 'Field', [text('2:4', 'Placeholder', '입력하세요')])], { type: 'COMPONENT', layoutMode: 'VERTICAL', layoutSizingHorizontal: 'FIXED' });
const card = (children, rest = {}) => frame('9:1', 'Card/Default', children, { type: 'COMPONENT', fills: [solid(1, 1, 1)], ...rest });

/** An instance as Figma returns it: the same layers with the instance's ID in front. */
function instanceOf(component, id, change = () => {}) {
  const node = { ...structuredClone(component), id, type: 'INSTANCE', componentId: component.id };
  const prefix = (parent) => { for (const child of parent.children ?? []) { child.id = `I${id};${child.id.split(';').at(-1)}`; prefix(child); } };
  prefix(node);
  change(node);
  return node;
}
const relabel = (value) => (node) => { node.children[0].characters = value; };

async function project(t) {
  const out = await mkdtemp(join(tmpdir(), 'figma-nested-'));
  t.after(() => rm(out, { recursive: true, force: true }));
  const root = join(out, 'Shop/file123');
  return {
    convert: (pages, { nodeId, skipFailures = false } = {}) => convertPayload({
      payload: { document: { id: '0:0', name: 'Document', type: 'DOCUMENT', children: pages } },
      metadata: { name: 'test', folder_name: 'Shop' }, figma: { fileKey: 'file123', nodeId }, out, tokens: {}, skipFailures,
    }),
    read: (file) => readFile(join(root, file), 'utf8'),
    exists: (file) => access(join(root, file)).then(() => true, () => false),
  };
}

test('an instance inside a component renders its component with only what differs', async (t) => {
  const { convert, read } = await project(t);
  const send = instanceOf(button(), '9:2', (node) => { relabel('보내기')(node); node.fills = [red]; node.name = 'SendButton'; });
  await convert([page('0:1', 'Sample', [button(), card([send])])]);
  const tsx = await read('Sample/CardDefault.tsx');
  assert.match(tsx, /import \{ ButtonPrimary \} from '\.\/ButtonPrimary';/);
  assert.match(tsx, /<ButtonPrimary style=\{\{"backgroundColor":"#E61A1A"\}\}>\{label\}<\/ButtonPrimary>/);
  assert.match(tsx, /label = "보내기"/);
  assert.doesNotMatch(await read('Sample/CardDefault.css'), /card-default-1/);
  const manifest = JSON.parse(await read('Sample/manifest.json'));
  assert.deepEqual(manifest.find(({ name }) => name === 'Card/Default').uses, ['1:1']);
  // The instance belongs to the card, so the button's stories do not list it.
  assert.equal(manifest.find(({ name }) => name === 'Button/Primary').instances, undefined);
});

test('an unchanged instance passes nothing but its text', async (t) => {
  const { convert, read } = await project(t);
  await convert([page('0:1', 'Sample', [button(), card([instanceOf(button(), '9:2')])])]);
  assert.match(await read('Sample/CardDefault.tsx'), /<ButtonPrimary>\{label\}<\/ButtonPrimary>/);
});

test('an instance that fills its parent gives up the size of its component', async (t) => {
  const { convert, read } = await project(t);
  const fixed = button({ layoutSizingHorizontal: 'FIXED' });
  const fill = instanceOf(fixed, '9:2', (node) => { node.layoutSizingHorizontal = 'FILL'; });
  await convert([page('0:1', 'Sample', [fixed, card([fill], { layoutMode: 'VERTICAL' })])]);
  assert.match(await read('Sample/CardDefault.tsx'), /style=\{\{"alignSelf":"stretch","width":"auto"\}\}/);
});

test('a control inside a component is the working control', async (t) => {
  const { convert, read } = await project(t);
  const field = instanceOf(input(), '9:2', (node) => { node.children[1].children[0].characters = '메시지 입력'; node.layoutSizingHorizontal = 'FILL'; });
  const { warnings } = await convert([page('0:1', 'Sample', [input(), card([field])])]);
  const tsx = await read('Sample/CardDefault.tsx');
  assert.match(tsx, /<TextInputDefault (?=[^>]*label=\{label\})(?=[^>]*placeholder=\{placeholder\})[^>]*style=\{\{[^}]*"width":"auto"[^}]*\}\} \/>/);
  // The input takes only a string here.
  assert.match(tsx, /label\?: ReactNode; placeholder\?: string/);
  assert.deepEqual(warnings.map(({ message }) => message), ['이 안에서의 입력·클릭은 아직 앱으로 전달되지 않습니다']);
});

test('copies an instance whose inner layers differ, and says so', async (t) => {
  const { convert, read } = await project(t);
  const changed = instanceOf(button(), '9:2', (node) => { node.children.push(text('I9:2;5:5', 'Badge', '새 글')); });
  const { warnings } = await convert([page('0:1', 'Sample', [button(), card([changed])])]);
  const tsx = await read('Sample/CardDefault.tsx');
  assert.doesNotMatch(tsx, /ButtonPrimary/);
  assert.match(tsx, /<button className=/);
  assert.match(warnings[0].message, /모양을 복사했습니다/);
});

test('copies overlays and components that this file does not have', async (t) => {
  const { convert, read } = await project(t);
  const remote = instanceOf(frame('7:7', 'Other/Default', [text('7:8', 'Note', '외부')], { type: 'COMPONENT' }), '9:3');
  await convert([page('0:1', 'Sample', [snackbar(), card([instanceOf(snackbar(), '9:2'), remote])])]);
  assert.doesNotMatch(await read('Sample/CardDefault.tsx'), /<(?:Snackbar|Other)Default/);
});

test('components can be nested more than once', async (t) => {
  const { convert, read } = await project(t);
  const inner = card([instanceOf(button(), '9:2')]);
  const outer = frame('10:1', 'Panel/Default', [instanceOf(inner, '10:2', (node) => { node.children[0].componentId = '1:1'; relabel('확인')(node.children[0]); })], { type: 'COMPONENT' });
  await convert([page('0:1', 'Sample', [button(), inner, outer])]);
  const tsx = await read('Sample/PanelDefault.tsx');
  assert.match(tsx, /<CardDefault label=\{label\} \/>/);
  assert.match(tsx, /label = "확인"/);
});

test('imports a component of another page, also when both have the same name', async (t) => {
  const { convert, read } = await project(t);
  const other = frame('9:1', 'Button/Primary', [frame('9:4', 'Row', [text('9:5', 'Title', '제목')])], { type: 'COMPONENT' });
  const group = frame('10:1', 'Group/Default', [instanceOf(button(), '10:2'), instanceOf(other, '10:3')], { type: 'COMPONENT' });
  await convert([page('0:1', 'Sample', [button()]), page('0:2', 'Forms', [other, group])]);
  const tsx = await read('Forms/GroupDefault.tsx');
  assert.match(tsx, /import \{ ButtonPrimary \} from '\.\.\/Sample\/ButtonPrimary';/);
  assert.match(tsx, /import \{ ButtonPrimary as ButtonPrimary2 \} from '\.\/ButtonPrimary';/);
});

test('converting one component also converts what it uses', async (t) => {
  const { convert, exists } = await project(t);
  await convert([page('0:1', 'Sample', [button(), input(), card([instanceOf(button(), '9:2')])])], { nodeId: '9:1' });
  assert.equal(await exists('Sample/ButtonPrimary.tsx'), true);
  assert.equal(await exists('Sample/TextInputDefault.tsx'), false);
});

test('a used component keeps its file while an earlier output imports it', async (t) => {
  const { convert, read } = await project(t);
  const pages = (name) => [page('0:1', 'Sample', [button({ name }), card([instanceOf(button({ name }), '9:2')])])];
  await convert(pages('Button/Primary'));
  await assert.rejects(convert(pages('Button/Main'), { nodeId: '1:1' }), /Card\/Default \(9:1\) in Sample uses Button\/Primary \(1:1\).*convert the full Figma file/);
  assert.match(await read('Sample/ButtonPrimary.tsx'), /ButtonPrimary/);
  await convert(pages('Button/Main'));
  assert.match(await read('Sample/CardDefault.tsx'), /<ButtonMain>/);
});

test('does not import a component that could not be converted', async (t) => {
  const { convert, read } = await project(t);
  const broken = input();
  broken.children.pop();
  const { failures } = await convert([page('0:1', 'Sample', [broken, card([instanceOf(broken, '9:2')])])], { skipFailures: true });
  assert.deepEqual(failures.map(({ node }) => node.id), ['2:1']);
  assert.doesNotMatch(await read('Sample/CardDefault.tsx'), /TextInputDefault/);
});

test('buttons of a named behavior keep their component and get the behavior', async (t) => {
  const { convert, read } = await project(t);
  const dialog = frame('9:1', 'Dialog/Default', [text('9:5', 'Title', '삭제할까요?'), instanceOf(button(), '9:2', (node) => { node.name = 'Confirm'; relabel('삭제')(node); })], { type: 'COMPONENT', layoutMode: 'VERTICAL' });
  const { warnings } = await convert([page('0:1', 'Sample', [button(), dialog])]);
  assert.match(await read('Sample/DialogDefault.tsx'), /<ButtonPrimary onClick=\{\(\) => onConfirm\?\.\(\)\}>\{confirmText\}<\/ButtonPrimary>/);
  assert.deepEqual(warnings, []);
});
