import test from 'node:test';
import assert from 'node:assert/strict';
import { convertNode } from '../scripts/figma/render/react.mjs';
import { renderKey } from '../scripts/figma/render/reuse.mjs';
import { storySource } from '../scripts/figma/output/stories.mjs';

const absoluteBoundingBox = { x: 0, y: 0, width: 260, height: 44 };
const text = (name, characters) => ({ name, characters, type: 'TEXT', id: name, absoluteBoundingBox });
const frame = (name, children = []) => ({ name, children, type: 'FRAME', id: name, absoluteBoundingBox });
const component = (name, children) => ({ name, children, type: 'COMPONENT', id: '1:1', absoluteBoundingBox });

test('generates native HTML controls from Figma layer text', () => {
  const input = component('TextInput/Default', [text('Label', '사용자명'), frame('Field', [text('Placeholder', '입력하세요')])]);
  assert.match(convertNode(input).tsx, /placeholder = "입력하세요"/);
  assert.match(convertNode(input).tsx, /사용자명/);

  const checkbox = component('Checkbox/Default', [frame('Box'), text('Label', '동의')]);
  assert.match(convertNode(checkbox).tsx, /<input \{\.\.\.props\} type="checkbox"/);
  assert.match(convertNode(checkbox).tsx, /동의/);

  const select = component('Select/Native', [text('Label', '크기'), frame('Field', [text('Placeholder', '고르세요')]), frame('Options', [text('Option', '작게'), text('Option', '크게')])]);
  const generated = convertNode(select).tsx;
  assert.match(generated, /<select \{\.\.\.props\}/);
  assert.match(generated, /options = \["작게","크게"\]/);
  assert.doesNotMatch(generated, /보통/);
  const story = storySource({ entries: [{ name: 'SelectNative', node: select }], page: { id: '0:1', name: 'Page 1' }, projectName: 'Sample', fileKey: 'file123' });
  assert.match(story, /await userEvent\.selectOptions\(select, "작게"\)/);
  select.children[2].children[0].characters = ' 작게 ';
  const trimmed = storySource({ entries: [{ name: 'SelectNative', node: select }], page: { id: '0:1', name: 'Page 1' }, projectName: 'Sample', fileKey: 'file123' });
  assert.match(trimmed, /await userEvent\.selectOptions\(select, "작게"\)/);

  const details = component('Details/Default', [text('Summary', '안내'), text('Content', '본문')]);
  assert.match(convertNode(details).tsx, /<details/);
  assert.match(convertNode(details).tsx, /summary = "안내"/);
  assert.match(convertNode(details).tsx, /본문/);
});

test('does not invent native select options absent from Figma', () => {
  const select = component('Select/Native', [text('Label', '크기'), frame('Field', [text('Placeholder', '고르세요')]), frame('Options')]);
  assert.throws(() => convertNode(select), /Options must contain Option text layers/);
  select.children[2].children = [text('Option', '작게'), text('Option', '작게')];
  assert.throws(() => convertNode(select), /Option labels must be unique/);
});

test('rejects prototype behavior that semantic conversion cannot render', () => {
  const variableId = 'VariableID:1:2';
  const checkbox = component('Checkbox/Default', [frame('Box'), text('Label', '동의')]);
  checkbox.interactions = [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'SET_VARIABLE', variableId, variableValue: { resolvedType: 'BOOLEAN', value: false } }] }];
  checkbox.children[1].boundVariables = { visible: { id: variableId } };
  assert.throws(() => convertNode(checkbox), /prototype actions and variable-bound visibility are not supported/);
});

test('matches an unchanged semantic instance and converts an overridden instance', () => {
  const source = component('Select/Native', [text('Label', '크기'), frame('Field', [text('Placeholder', '고르세요')]), frame('Options', [text('Option', '작게')])]);
  const instance = structuredClone(source);
  instance.id = '2:1';
  instance.type = 'INSTANCE';
  instance.componentId = source.id;
  assert.equal(renderKey(instance, new Map(), 'file123'), renderKey(source, new Map(), 'file123'));
  instance.children[2].children[0].characters = '보통';
  assert.notEqual(renderKey(instance, new Map(), 'file123'), renderKey(source, new Map(), 'file123'));
  const converted = convertNode(instance);
  assert.equal(converted.name, 'SelectNativeInstance21');
  assert.match(converted.tsx, /options = \["보통"\]/);
});

test('preserves literal HTML entity text in input and option attributes', () => {
  const input = component('TextInput/Default', [text('Label', '이름'), frame('Field', [text('Placeholder', 'A &amp; B')])]);
  assert.match(convertNode(input).tsx, /placeholder = "A &amp; B"/);
  const select = component('Select/Native', [text('Label', '크기'), frame('Field', [text('Placeholder', '선택')]), frame('Options', [text('Option', 'A &amp; B')])]);
  assert.match(convertNode(select).tsx, /options = \["A &amp; B"\]/);
});

test('scopes semantic instance CSS when the instance overrides its width', () => {
  const source = component('TextInput/Default', [text('Label', '이름'), frame('Field', [text('Placeholder', '입력')])]);
  source.absoluteBoundingBox = { x: 0, y: 0, width: 260, height: 84 };
  const instance = structuredClone(source);
  instance.id = '2:1';
  instance.type = 'INSTANCE';
  instance.componentId = source.id;
  instance.absoluteBoundingBox.width = 400;
  const original = convertNode(source);
  const overridden = convertNode(instance);
  assert.match(original.css, /\.figma-text-input \{/);
  assert.match(overridden.css, /\.figma-text-input-instance21 \{/);
  assert.match(overridden.css, /width: 400px/);
  assert.match(overridden.tsx, /className=\{"figma-text-input-instance21" \+/);
  assert.doesNotMatch(original.css, /instance21/);
});
