import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnosticsFromOutput, fixtureLine } from '../scripts/ci-diagnostics.mjs';

test('maps Figma layout findings to the matching fixture node', () => {
  const fixture = '{\n  "id": "2:5",\n  "id": "2:3"\n}';
  assert.equal(fixtureLine(fixture, '2:3'), 3);
  assert.deepEqual(diagnosticsFromOutput('Figma strict layout', '- Button (2:3): absolute positioning is not allowed', fixture), [
    { check: 'Figma strict layout', message: 'Button (2:3): absolute positioning is not allowed', path: 'test/fixtures/button-node.json', line: 3 },
  ]);
});

test('keeps a warning without a file location for the review summary', () => {
  assert.deepEqual(diagnosticsFromOutput('library build', 'WARN deprecated package', ''), [
    { check: 'library build', message: 'WARN deprecated package', path: null, line: null },
  ]);
});
