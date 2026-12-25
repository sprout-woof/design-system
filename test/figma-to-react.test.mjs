import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { layoutIssues } from '../scripts/figma/checks/layout.mjs';
import { hasNode, parseFigmaUrl, selectNodes } from '../scripts/figma/source/nodes.mjs';
import { convertNode } from '../scripts/figma/render/react.mjs';
import { renderKey } from '../scripts/figma/render/reuse.mjs';
import { tokenVariables } from '../scripts/figma/source/tokens.mjs';
import { tokenIssues } from '../scripts/figma/checks/tokens.mjs';
import { reactName } from '../scripts/figma/source/names.mjs';

test('parses a Figma design link', () => {
  assert.deepEqual(parseFigmaUrl('https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-4'), {
    fileKey: 'o87CApWHofYXTisObUnH6X', nodeId: '2:4',
  });
});

test('discovers multiple components on a page and refuses to guess for a stale ID', () => {
  const page = { type: 'CANVAS', children: [
    { id: '2:5', name: 'Button/Primary', type: 'COMPONENT' },
    { id: '3:1', name: 'Card', type: 'COMPONENT' },
  ] };
  assert.equal(selectNodes({ document: page }).length, 2);
  assert.deepEqual(selectNodes({ document: page }, '2:4', 'Card', true).map((node) => node.id), ['3:1']);
  assert.throws(() => selectNodes({ document: page }, '2:4', undefined, true), /multiple components/);
});

test('selects components only from the requested page', () => {
  const payload = { document: { type: 'DOCUMENT', children: [
    { id: '0:1', name: 'Page 1', type: 'CANVAS', children: [{ id: '2:5', name: 'Button/Primary', type: 'COMPONENT' }] },
    { id: '0:2', name: 'Page 2', type: 'CANVAS', children: [{ id: '3:1', name: 'Card', type: 'COMPONENT' }] },
  ] } };
  assert.equal(hasNode(payload, '0:1'), true);
  assert.deepEqual(selectNodes(payload, '0:1').map((node) => node.id), ['2:5']);
});

test('selects only the requested component set', () => {
  const payload = { document: { type: 'DOCUMENT', children: [
    { id: '0:1', type: 'CANVAS', children: [
      { id: '10:1', type: 'COMPONENT_SET', children: [{ id: '10:2', name: 'Button/Primary', type: 'COMPONENT' }] },
      { id: '20:1', name: 'RadioGroup/Default', type: 'COMPONENT' },
    ] },
  ] } };
  assert.deepEqual(selectNodes(payload, '10:1').map((node) => node.id), ['10:2']);
});

test('selects and converts an instance with its own node ID', async () => {
  const fixture = JSON.parse(await readFile(new URL('./fixtures/button-node.json', import.meta.url), 'utf8'));
  const original = fixture.document.children.find((node) => node.id === '2:5');
  const instance = structuredClone(original);
  instance.id = '29:17';
  instance.type = 'INSTANCE';
  instance.componentId = original.id;
  instance.overrides = [{ id: instance.id, overriddenFields: ['fills'] }];
  const page = { type: 'CANVAS', children: [original, { type: 'FRAME', children: [instance] }] };
  assert.deepEqual(selectNodes({ document: page }, null, 'Button/Primary').map((node) => node.id), ['2:5', '29:17']);
  const tokens = tokenVariables(JSON.parse(await readFile(new URL('./fixtures/tokens.json', import.meta.url), 'utf8')));
  assert.equal(renderKey(instance, tokens.variables, 'file123'), renderKey(original, tokens.variables, 'file123'));
  instance.fills[0].boundVariables.color.id = 'VariableID:29:13';
  assert.notEqual(renderKey(instance, tokens.variables, 'file123'), renderKey(original, tokens.variables, 'file123'));
  const result = convertNode(instance, tokens.variables);
  assert.equal(result.name, 'ButtonPrimaryInstance2917');
  assert.match(result.css, /var\(--sprout__color-overrideSample\)/);
});

test('requires predictable Figma component names', () => {
  assert.equal(reactName('Button/Primary'), 'ButtonPrimary');
  assert.throws(() => reactName('button/primary'), /Invalid Figma component name/);
  assert.throws(() => reactName('Button/Primary button'), /Invalid Figma component name/);
});

test('generates React and CSS from a component node', async () => {
  const fixture = JSON.parse(await readFile(new URL('./fixtures/button-node.json', import.meta.url), 'utf8'));
  const tokens = JSON.parse(await readFile(new URL('./fixtures/tokens.json', import.meta.url), 'utf8'));
  const output = tokenVariables(tokens);
  const { name, tsx, css } = convertNode(fixture.document.children.find((node) => node.id === '2:5'), output.variables);
  assert.equal(name, 'ButtonPrimary');
  assert.match(tsx, /export function ButtonPrimary\(\{ className, children = "Button", \.\.\.props \}: ButtonPrimaryProps\)/);
  assert.doesNotMatch(tsx, /Source:/);
  assert.match(convertNode(fixture.document.children.find((node) => node.id === '2:5'), output.variables, false, 'o87CApWHofYXTisObUnH6X').tsx, /https:\/\/www\.figma\.com\/design\/o87CApWHofYXTisObUnH6X\/\?node-id=2-5/);
  assert.match(tsx, /<button type="button" \{\.\.\.props\} className=\{"figma-button-primary" \+/);
  assert.match(tsx, /<span className="figma-button-primary-1">\{children\}<\/span>/);
  assert.match(css, /background-color: var\(--sprout__color-primary\);/);
  assert.match(css, /color: var\(--sprout__color-onPrimary\);/);
  assert.match(output.css, /--sprout__color-primary: #2563EB;/);
  assert.match(css, /border-radius: var\(--sprout__radius-button\);/);
  assert.match(css, /gap: var\(--sprout__spacing-none\);/);
  assert.match(css, /justify-content: center;/);
  assert.match(css, /align-items: center;/);
  assert.doesNotMatch(css, /position: absolute;/);
  assert.match(css, /font-size: 16px;/);
  assert.match(css, /font-weight: 600;/);
  assert.match(css, /width: 200px;/);
});

test('strict layout accepts the Figma button and reports invalid changes', async () => {
  const fixture = JSON.parse(await readFile(new URL('./fixtures/button-node.json', import.meta.url), 'utf8'));
  const node = structuredClone(fixture.document.children.find((item) => item.id === '2:5'));
  const tokens = tokenVariables(JSON.parse(await readFile(new URL('./fixtures/tokens.json', import.meta.url), 'utf8')));
  assert.doesNotThrow(() => convertNode(node, tokens.variables, true));
  node.layoutMode = 'NONE';
  assert.throws(() => convertNode(node, tokens.variables, true), /Auto Layout/);
  node.layoutMode = 'HORIZONTAL';
  node.itemSpacing = 8;
  delete node.boundVariables.itemSpacing;
  assert.throws(() => convertNode(node, tokens.variables, true), /itemSpacing must use/);
  node.paddingLeft = 8;
  delete node.boundVariables.paddingLeft;
  node.children[0].layoutPositioning = 'ABSOLUTE';
  assert.deepEqual(layoutIssues(node, tokens.variables), [
    'Button/Primary (2:5): itemSpacing must use a registered Figma Variable',
    'Button/Primary (2:5): paddingLeft must use a registered Figma Variable',
    'Button (2:3): absolute positioning is not allowed',
  ]);
  assert.throws(() => convertNode(node, tokens.variables, true), /Layout validation failed \(3 issues\)/);
  node.itemSpacing = 0;
  node.paddingLeft = 0;
  delete node.children[0].layoutPositioning;
  const { css } = convertNode(node, tokens.variables, true);
  assert.match(css, /display: flex;/);
  assert.match(css, /flex-direction: row;/);
  assert.match(css, /justify-content: center;/);
  assert.match(css, /align-items: center;/);
  assert.doesNotMatch(css, /^\s*(?:left|top):/m);
  node.children[0].layoutPositioning = 'ABSOLUTE';
  assert.throws(() => convertNode(node, tokens.variables, true), /absolute positioning is not allowed/);
});

test('rejects fixed color and spacing even when their values match tokens', async () => {
  const fixture = JSON.parse(await readFile(new URL('./fixtures/button-node.json', import.meta.url), 'utf8'));
  const secondary = structuredClone(fixture.document.children.find((node) => node.id === '13:2'));
  const tokens = tokenVariables(JSON.parse(await readFile(new URL('./fixtures/tokens.json', import.meta.url), 'utf8')));
  assert.deepEqual(tokenIssues(secondary, tokens.variables), []);
  assert.deepEqual(layoutIssues(secondary, tokens.variables), []);
  secondary.fills[0].boundVariables = {};
  delete secondary.boundVariables.paddingLeft;
  assert.deepEqual(tokenIssues(secondary, tokens.variables), [
    'Button/Secondary (13:2): fill color must use a registered Figma Variable or style',
  ]);
  assert.deepEqual(layoutIssues(secondary, tokens.variables), [
    'Button/Secondary (13:2): paddingLeft must use a registered Figma Variable',
  ]);
});
