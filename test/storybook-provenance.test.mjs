import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

async function stories(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => entry.isDirectory()
    ? stories(join(directory, entry.name))
    : entry.name.endsWith('.stories.tsx') ? [join(directory, entry.name)] : []));
  return nested.flat();
}

test('every Storybook sample outside the React library renders a component generated from a Figma node', async () => {
  const root = new URL('..', import.meta.url).pathname;
  const files = [...await stories(join(root, 'stories')), ...await stories(join(root, 'examples/figma'))];
  assert.ok(files.length > 0);
  for (const file of files) {
    const story = await readFile(file, 'utf8');
    const componentImports = [...story.matchAll(/^import \{ \w+(?: as \w+)? \} from '(\.[^']+)';$/gm)];
    assert.ok(componentImports.length > 0, `${file} has no component import`);
    for (const [, sourcePath] of componentImports) {
      const component = await readFile(resolve(dirname(file), `${sourcePath}.tsx`), 'utf8');
      assert.match(component, /generated from Figma node \S+\. Source: https:\/\/www\.figma\.com\/design\//i, `${file} imports a hand-written sample`);
    }
  }
});

test('the React library only holds components added from its registry', async () => {
  const directory = new URL('../examples/react/', import.meta.url).pathname;
  const { components } = JSON.parse(await readFile(join(directory, 'library.json'), 'utf8'));
  const demos = (await stories(directory)).filter((file) => !file.startsWith(join(directory, 'projects'))).map(async (file) => (await readFile(file, 'utf8')).match(/from '\.\/demos\/([a-z0-9-]+)'/)?.[1]);
  assert.deepEqual((await Promise.all(demos)).sort(), components);
});
