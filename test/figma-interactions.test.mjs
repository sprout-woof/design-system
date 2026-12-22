import test from 'node:test';
import assert from 'node:assert/strict';
import { convertNode } from '../scripts/figma/react.mjs';
import { storySource } from '../scripts/figma/source.mjs';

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
  const story = storySource({ entries: [{ node, name: 'VisibilityExample' }], page: { id: '0:1', name: 'Page 1' }, projectName: 'Sample', fileName: 'test', fileKey: 'file123' });
  assert.match(story, /await userEvent\.click\(button0\)/);
  assert.match(story, /\.toBeNull\(\)/);
  assert.match(story, /\.not\.toBeNull\(\)/);
});

test('rejects interactions that cannot be translated to visibility state', () => {
  const node = sample();
  node.children[0].interactions[0].actions[0].variableId = 'VariableID:unknown';
  assert.throws(() => convertNode(node), /no layer binds its visibility/);
  node.children[0].interactions[0].actions[0].variableId = 'VariableID:45:16';
  node.children[0].interactions[0].trigger.type = 'ON_HOVER';
  assert.throws(() => convertNode(node), /only one ON_CLICK/);
});
