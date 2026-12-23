import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pageForNode, storyOutputs, storySource } from '../scripts/figma/source.mjs';

const fixture = JSON.parse(await readFile(new URL('./fixtures/semantic-node.json', import.meta.url), 'utf8'));

test('records the containing Figma page and groups generated stories by project', () => {
  const node = fixture.document.children.find((child) => child.name === 'Select/Dropdown');
  const payload = { document: { type: 'DOCUMENT', children: [{ ...fixture.document, id: '0:1', name: 'Page 1' }] } };
  const page = pageForNode(payload, node.id);
  assert.equal(page.id, '0:1');
  const source = storySource({
    entries: [{ name: 'SelectDropdown', node }],
    page,
    projectName: 'Actual Project',
    fileName: 'Components',
    fileKey: 'file123',
  });
  assert.match(source, /Actual Project\/Components \(file123\)\//);
  assert.match(source, /Select\/Dropdown/);
  assert.match(source, /node-id=32-15/);
});

test('adds instance previews to the source component story', () => {
  const source = storySource({
    entries: [
      { name: 'ButtonPrimary', node: { id: '2:5', name: 'Button/Primary', type: 'COMPONENT' } },
      { name: 'ButtonPrimaryInstance2917', reuseName: 'ButtonPrimary', node: { id: '29:17', name: 'Button/Primary', type: 'INSTANCE', componentId: '2:5', overrides: [{ overriddenFields: ['fills'] }] } },
    ],
    page: { id: '0:1', name: 'Page 1' },
    projectName: 'Sample',
    fileName: 'test',
    fileKey: 'file123',
  });
  assert.match(source, /export const Original: Story/);
  assert.match(source, /export const Instance2917: Story/);
  assert.match(source, /Overridden fields: fills/);
  assert.match(source, /node-id=29-17/);
  assert.match(source, /render: \(\) => <ButtonPrimary \/>/);
  assert.doesNotMatch(source, /import \{ ButtonPrimaryInstance2917 \}/);
});

test('rejects Storybook output paths shared by different component names', () => {
  const page = { id: '0:1', name: 'Page 1' };
  const groups = ['Button/Primary', 'ButtonPrimary'].map((name) => ({
    page,
    directory: 'Actions',
    entries: [{ node: { name, type: 'COMPONENT' } }],
  }));
  assert.throws(() => storyOutputs(groups), /overwrite the same Storybook story file/);
});

test('an instance-only story can reuse a component from another page', () => {
  const source = storySource({
    entries: [{ name: 'ButtonPrimaryInstance2915', reuseName: 'ButtonPrimary', directory: 'Examples', reuseDirectory: 'Actions', node: { id: '29:15', name: 'Button/Primary', type: 'INSTANCE', componentId: '2:5' } }],
    page: { id: '0:2', name: 'Examples' },
    projectName: 'Sample',
    fileName: 'test',
    fileKey: 'file123',
  });
  assert.match(source, /component: Actions_ButtonPrimary,/);
  assert.match(source, /import \{ ButtonPrimary as Actions_ButtonPrimary \} from '\.\.\/Actions\/ButtonPrimary';/);
  assert.match(source, /render: \(\) => <Actions_ButtonPrimary \/>/);
  assert.doesNotMatch(source, /component: ButtonPrimaryInstance2915/);
});
