import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { addComponents, listComponents } from '../scripts/react-library/library.mjs';

const ui = (name, content, more = {}) => ({ name, files: [{ path: `registry/new-york-v4/ui/${name}.tsx`, content }], ...more });
const demo = (name, content, more = {}) => ({ name: `${name}-demo`, files: [{ path: `registry/new-york-v4/examples/${name}-demo.tsx`, content }], ...more });
const registry = {
  index: [{ name: 'button' }, { name: 'dialog' }, { name: 'tooltip' }, { name: 'link' }, { name: 'odd' }, { name: 'chart' }],
  'styles/new-york-v4/button': ui('button', 'import { cn } from "cn"\n', { dependencies: ['cn'] }),
  'styles/new-york-v4/dialog': ui('dialog', 'import { Button } from "@/registry/new-york-v4/ui/button"\nimport { Dialog } from "radix-ui"\n', { dependencies: ['radix-ui@^1'] }),
  'styles/new-york-v4/dialog-demo': demo('dialog', 'import { Dialog } from "@/registry/new-york-v4/ui/dialog"\n', { registryDependencies: ['dialog'] }),
  'styles/new-york-v4/tooltip': ui('tooltip', 'import { cn } from "cn"\n', { dependencies: ['cn'] }),
  'styles/new-york-v4/tooltip-demo': demo('tooltip', 'export default 1\n'),
  'styles/new-york-v4/link': ui('link', 'import Link from "next/link"\n'),
  'styles/new-york-v4/link-demo': demo('link', ''),
  'styles/new-york-v4/odd': ui('odd', '', { dependencies: ['--global'] }),
};
const read = async (path) => {
  if (!registry[path]) throw new Error(`HTTP 404: ${path}`);
  return registry[path];
};

async function workspace(t) {
  const root = await mkdtemp(join(tmpdir(), 'react-library-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'examples/react/ui'), { recursive: true });
  await writeFile(join(root, 'package.json'), JSON.stringify({ devDependencies: { cn: '1', '@storybook/react-vite': '1' } }));
  await writeFile(join(root, 'examples/react/library.json'), JSON.stringify({ components: [] }));
  const installed = [];
  return { root, installed, options: { root, read, install: async (specs) => { installed.push(...specs); } }, file: (path) => readFile(join(root, 'examples/react', path), 'utf8') };
}

test('adds a component with what it uses, its example and only the missing packages', async (t) => {
  const { options, installed, file } = await workspace(t);
  assert.deepEqual(await addComponents(['dialog'], options), ['dialog']);
  assert.deepEqual(installed, ['radix-ui@^1']);
  assert.match(await file('ui/dialog.tsx'), /from "\.\.\/ui\/button"/);
  assert.match(await file('ui/button.tsx'), /from "cn"/);
  assert.match(await file('demos/dialog.tsx'), /from "\.\.\/ui\/dialog"/);
  assert.match(await file('Dialog.stories.tsx'), /title: 'React\/Dialog'/);
  assert.deepEqual(JSON.parse(await file('library.json')).components, ['dialog']);
  assert.deepEqual((await listComponents(options)).filter(({ added }) => added).map(({ name }) => name), ['dialog']);
  assert.deepEqual(await addComponents(['dialog'], options), []);
});

test('keeps files that were edited and wraps an example in its provider', async (t) => {
  const { root, options, file } = await workspace(t);
  await writeFile(join(root, 'examples/react/ui/tooltip.tsx'), 'edited');
  await addComponents(['tooltip'], options);
  assert.equal(await file('ui/tooltip.tsx'), 'edited');
  assert.match(await file('Tooltip.stories.tsx'), /<TooltipProvider><Demo \/><\/TooltipProvider>/);
});

test('writes and installs nothing when a component cannot be used', async (t) => {
  const { options, installed, file } = await workspace(t);
  await assert.rejects(addComponents(['../x'], options), /추가할 수 없습니다/);
  await assert.rejects(addComponents(['chart'], options), /추가할 수 없습니다/);
  await assert.rejects(addComponents(['link'], options), /"next"/);
  await assert.rejects(addComponents(['odd'], options), /올바른 패키지 이름/);
  assert.deepEqual(installed, []);
  await assert.rejects(file('ui/link.tsx'), /ENOENT/);
});

test('every component links to its docs, and to an example when the site has one', async (t) => {
  const { options } = await workspace(t);
  const list = await listComponents({ ...options, read: async () => [{ name: 'dialog' }, { name: 'sidebar' }] });
  assert.deepEqual(list.map(({ docs, preview }) => [docs, preview]), [
    ['https://ui.shadcn.com/docs/components/radix/dialog', 'https://ui.shadcn.com/view/new-york-v4/dialog-demo'],
    ['https://ui.shadcn.com/docs/components/radix/sidebar', null],
  ]);
});
