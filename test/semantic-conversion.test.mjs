import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { convertNode } from '../scripts/figma/react.mjs';
import { selectNodes } from '../scripts/figma/nodes.mjs';

const fixture = JSON.parse(await readFile(new URL('./fixtures/semantic-node.json', import.meta.url), 'utf8'));
const fileKey = 'o87CApWHofYXTisObUnH6X';

test('selects the requested Figma component from a page snapshot', () => {
  assert.deepEqual(selectNodes(fixture, '32:15').map((node) => node.name), ['Select/Dropdown']);
  assert.throws(() => selectNodes(fixture, '99:99'), /was not found in the input/);
});

test('converts the Figma dropdown pair into an interactive combobox', () => {
  const node = fixture.document.children.find((item) => item.name === 'Select/Dropdown');
  const { tsx } = convertNode(node, new Map(), false, fileKey);
  assert.match(tsx, /role="combobox"/);
  assert.match(tsx, /role="listbox"/);
  assert.match(tsx, /작게/);
  assert.match(tsx, /node-id=32-15/);
  assert.match(tsx, /document.addEventListener\('pointerdown', dismiss\)/);
  assert.match(tsx, /event.currentTarget.contains\(event.relatedTarget\)/);
  for (const missing of ['Trigger', 'Options']) {
    const invalid = structuredClone(node);
    invalid.children = invalid.children.filter((item) => item.name !== missing);
    assert.throws(() => convertNode(invalid), new RegExp(`exactly one ${missing}`));
  }
  const invalid = structuredClone(node);
  invalid.children.find((item) => item.name === 'Options').children[0].children = [];
  assert.throws(() => convertNode(invalid), /exactly one Label/);
  const empty = structuredClone(node);
  empty.children.find((item) => item.name === 'Options').children = [];
  assert.throws(() => convertNode(empty), /Options must contain Option items/);
  const duplicate = structuredClone(node);
  duplicate.children.push(structuredClone(duplicate.children.find((item) => item.name === 'Trigger')));
  assert.throws(() => convertNode(duplicate), /exactly one Trigger/);
});

test('validates semantic pairs on an instance before rendering it', () => {
  const instance = structuredClone(fixture.document.children.find((item) => item.name === 'Select/Dropdown'));
  instance.type = 'INSTANCE';
  instance.componentId = '32:15';
  instance.id = '40:1';
  instance.children = instance.children.filter((child) => child.name !== 'Options');
  assert.throws(() => convertNode(instance), /exactly one Options/);
});

test('semantic conversion validates layout and preserves JSX-significant labels', () => {
  const dropdown = structuredClone(fixture.document.children.find((item) => item.name === 'Select/Dropdown'));
  dropdown.layoutMode = 'NONE';
  assert.throws(() => convertNode(dropdown, new Map(), true), /Auto Layout/);
  dropdown.layoutMode = 'VERTICAL';
  dropdown.children.find((item) => item.name === 'Label').characters = '{1 + 1}';
  assert.ok(convertNode(dropdown).tsx.includes('className="figma-select-dropdown-label">{"{1 + 1}"}'));

  const radio = structuredClone(fixture.document.children.find((item) => item.name === 'RadioGroup/Default'));
  radio.children.find((item) => item.name === 'Legend').characters = '{1 + 1}';
  radio.children.find((item) => item.name === 'RadioOption').children.find((item) => item.name === 'Label').characters = 'A &amp; B';
  const { tsx } = convertNode(radio);
  assert.ok(tsx.includes('<legend>{"{1 + 1}"}</legend>'));
  assert.ok(tsx.includes('{"A &amp; B"}'));
});

test('converts every radio option and rejects incomplete pairs', () => {
  const node = fixture.document.children.find((item) => item.name === 'RadioGroup/Default');
  const { tsx } = convertNode(node, new Map(), false, fileKey);
  assert.match(tsx, /<fieldset/);
  assert.match(tsx, /type="radio"/);
  assert.match(tsx, /직접 수령/);
  assert.match(tsx, /node-id=32-27/);
  for (const missing of ['Radio', 'Label']) {
    const invalid = structuredClone(node);
    invalid.children.find((item) => item.name === 'RadioOption').children = invalid.children.find((item) => item.name === 'RadioOption').children.filter((item) => item.name !== missing);
    assert.throws(() => convertNode(invalid), new RegExp(`exactly one ${missing}`));
  }
  const empty = structuredClone(node);
  empty.children = empty.children.filter((item) => item.name !== 'RadioOption');
  assert.throws(() => convertNode(empty), /RadioOption items are required/);
});
