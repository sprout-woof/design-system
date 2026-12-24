import { readFile } from 'node:fs/promises';
import { reactName } from '../figma/source/names.mjs';

const data = JSON.parse(await readFile(new URL('../../design-data/components.json', import.meta.url), 'utf8'));
if (!Array.isArray(data.components)) throw new Error('components must be an array');

const ids = new Set();
const names = new Set();
for (const component of data.components) {
  const name = reactName(component.name);
  if (!/^\d+:\d+$/.test(component.original_id)) throw new Error(`Invalid original_id for ${component.name}`);
  if (ids.has(component.original_id)) throw new Error(`Duplicate original_id ${component.original_id}`);
  if (names.has(name)) throw new Error(`React name collision: ${name}`);
  ids.add(component.original_id);
  names.add(name);
}
console.log(`Validated ${data.components.length} component name(s)`);
