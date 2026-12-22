import { readFile } from 'node:fs/promises';
import { reactName } from './component-names.mjs';

const data = JSON.parse(await readFile(new URL('../design-data/components.json', import.meta.url), 'utf8'));
const examples = JSON.parse(await readFile(new URL('../design-data/instance-examples.json', import.meta.url), 'utf8'));
const tokens = JSON.parse(await readFile(new URL('../design-data/tokens.json', import.meta.url), 'utf8'));
if (!Array.isArray(data.components)) throw new Error('components must be an array');
if (!Array.isArray(examples.instances)) throw new Error('instances must be an array');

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

const instanceIds = new Set();
for (const instance of examples.instances) {
  if (!/^\d+:\d+$/.test(instance.original_id)) throw new Error(`Invalid instance ID ${instance.original_id}`);
  if (instanceIds.has(instance.original_id)) throw new Error(`Duplicate instance ID ${instance.original_id}`);
  if (!ids.has(instance.component_original_id)) throw new Error(`Unknown component for instance ${instance.original_id}`);
  if (!tokens.color[instance.overrides?.backgroundToken]) throw new Error(`Unknown background token for instance ${instance.original_id}`);
  if (instance.name || instance.suffix) throw new Error(`Instance ${instance.original_id} must use its node ID as the story suffix`);
  if (!instance.source_url?.endsWith(`node-id=${instance.original_id.replace(':', '-')}`)) throw new Error(`Invalid source URL for instance ${instance.original_id}`);
  instanceIds.add(instance.original_id);
}
console.log(`Validated ${examples.instances.length} instance example(s)`);
