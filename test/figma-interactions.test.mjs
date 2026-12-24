import test from 'node:test';
import assert from 'node:assert/strict';
import { convertNode } from '../scripts/figma/render/react.mjs';
import { renderKey } from '../scripts/figma/render/reuse.mjs';
import { storySource } from '../scripts/figma/output/stories.mjs';

function sample() {
  const variableId = 'VariableID:45:16';
  const node = {
    id: '45:17', name: 'Visibility/Example', type: 'COMPONENT', children: [
      {
        id: '45:19', name: 'Button/Primary', type: 'INSTANCE',
        interactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'SET_VARIABLE', variableId, variableValue: { type: 'BOOLEAN', resolvedType: 'BOOLEAN', value: false } }] }],
        children: [{ id: '45:20', name: 'Label', type: 'TEXT', characters: 'Hide target' }],
      },
      {
        id: '45:22', name: 'Button/Primary', type: 'INSTANCE',
        interactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'SET_VARIABLE', variableId, variableValue: { type: 'BOOLEAN', resolvedType: 'BOOLEAN', value: true } }] }],
        children: [{ id: '45:23', name: 'Label', type: 'TEXT', characters: 'Show target' }],
      },
      { id: '46:19', name: 'Button/Secondary', type: 'INSTANCE', boundVariables: { visible: { id: variableId } }, children: [{ id: '46:20', name: 'Label', type: 'TEXT', characters: 'Target disappears' }] },
    ],
  };
  function addBox(current) {
    current.absoluteBoundingBox = { x: 0, y: 0, width: 200, height: 60 };
    for (const child of current.children ?? []) addBox(child);
  }
  addBox(node);
  return node;
}

test('converts Figma click actions and visibility binding into working React state', () => {
  const node = sample();
  const { tsx } = convertNode(node);
  assert.match(tsx, /useState<Record<string, boolean>>\(\{"VariableID:45:16":true\}\)/);
  assert.match(tsx, /"VariableID:45:16": false/);
  assert.match(tsx, /"VariableID:45:16": true/);
  assert.match(tsx, /visibility\["VariableID:45:16"\] && <button/);
  const story = storySource({ entries: [{ node, name: 'VisibilityExample' }], page: { id: '0:1', name: 'Page 1' }, projectName: 'Sample', fileKey: 'file123' });
  assert.match(story, /await userEvent\.click\(button0\)/);
  assert.match(story, /\.toBeNull\(\)/);
  assert.match(story, /\.not\.toBeNull\(\)/);
});

test('an unchanged interactive instance matches its component despite its own layer IDs', () => {
  const component = sample();
  const instance = { ...structuredClone(component), id: '49:19', type: 'INSTANCE', componentId: component.id };
  const prefix = (node) => { for (const child of node.children ?? []) { child.id = `I49:19;${child.id}`; prefix(child); } };
  prefix(instance);
  assert.equal(renderKey(instance, new Map(), 'file123'), renderKey(component, new Map(), 'file123'));
  instance.children[0].interactions[0].actions[0].variableValue.value = true;
  assert.notEqual(renderKey(instance, new Map(), 'file123'), renderKey(component, new Map(), 'file123'));
});

test('rejects interactions that cannot be translated to visibility state', () => {
  const node = sample();
  node.children[0].interactions[0].actions[0].variableId = 'VariableID:unknown';
  assert.throws(() => convertNode(node), /no layer binds its visibility/);
  node.children[0].interactions[0].actions[0].variableId = 'VariableID:45:16';
  node.children[0].interactions[0].trigger.type = 'ON_HOVER';
  assert.throws(() => convertNode(node), /only one ON_CLICK/);
});

test('rejects hidden action controls instead of generating unreachable Storybook clicks', () => {
  const node = sample();
  node.children[0].boundVariables = { visible: { id: 'VariableID:45:16' } };
  node.children[0].visible = false;
  assert.throws(() => convertNode(node), /interactions inside variable-bound visibility/);
});

test('rejects nested interactive controls instead of generating nested buttons', () => {
  const node = sample();
  const outer = node.children[0];
  outer.type = 'FRAME';
  outer.name = 'ClickableFrame';
  outer.children.push({ id: '45:26', name: 'Button/Primary', type: 'INSTANCE', children: [] });
  assert.throws(() => convertNode(node), /nested interactive controls/);
});

test('rejects nested visibility bindings whose child cannot be asserted independently', () => {
  const node = sample();
  const target = node.children[2];
  node.children[2] = { id: '46:18', name: 'Wrapper', type: 'FRAME', boundVariables: { visible: { id: 'VariableID:other' } }, children: [target] };
  assert.throws(() => convertNode(node), /nested variable-bound visibility/);
});

test('uses the final value when a click sets the same variable more than once', () => {
  const node = sample();
  node.children[0].interactions[0].actions.push({
    type: 'SET_VARIABLE', variableId: 'VariableID:45:16',
    variableValue: { type: 'BOOLEAN', resolvedType: 'BOOLEAN', value: true },
  });
  const { tsx } = convertNode(node);
  assert.match(tsx, /"VariableID:45:16": true/);
  assert.doesNotMatch(tsx, /"VariableID:45:16": false/);
});
