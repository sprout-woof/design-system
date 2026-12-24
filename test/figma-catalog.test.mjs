import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogSource } from '../scripts/figma/output/catalog.mjs';

const entry = (rest) => ({ file_key: 'file123', project_name: 'Shop', page_name: 'Page 1', type: 'COMPONENT', name: 'Button/Primary', output: 'ButtonPrimary.tsx', original_id: '2:5', ...rest });

test('lists components by Figma ID with their defaults and instance overrides', () => {
  const source = catalogSource([
    { file: '/a/index.ts', manifest: [
      entry({ props: { children: 'Go' }, events: ['onClick'], instances: [{ original_id: '6:1', overridden_fields: ['fills'], props: { children: 'Buy' } }] }),
      entry({ type: 'INSTANCE', original_id: '6:2', output: 'ButtonPrimaryInstance62.tsx' }),
    ] },
    { file: '/b/index.ts', manifest: [entry({ file_key: 'file456' })] },
  ]);
  assert.match(source, /import \* as page1 from "\/b\/index\.ts";/);
  assert.doesNotMatch(source, /6:2/);
  const page0 = { ButtonPrimary: 'first' };
  const page1 = { ButtonPrimary: 'second' };
  const catalog = new Function('page0', 'page1', `return ${source.slice(source.indexOf('= [') + 2)}`)(page0, page1);
  assert.deepEqual(catalog, [
    { id: 'file123/2:5', name: 'Button/Primary', project: 'Shop', page: 'Page 1', props: { children: 'Go' }, events: ['onClick'], instances: [{ id: 'file123/6:1', props: { children: 'Buy' } }], component: 'first' },
    { id: 'file456/2:5', name: 'Button/Primary', project: 'Shop', page: 'Page 1', props: {}, events: [], instances: [], component: 'second' },
  ]);
});
