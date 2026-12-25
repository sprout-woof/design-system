import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { projectFolders } from '../scripts/react-library/projects.mjs';
import { TOKEN_STORIES, updateTokenStories } from '../scripts/figma/output/token-stories.mjs';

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
  const { components, projects } = JSON.parse(await readFile(join(directory, 'library.json'), 'utf8'));
  const demos = (await stories(directory)).filter((file) => !file.startsWith(join(directory, 'projects'))).map(async (file) => (await readFile(file, 'utf8')).match(/from '\.\/demos\/([a-z0-9-]+)'/)?.[1]);
  assert.deepEqual((await Promise.all(demos)).sort(), components);
  assert.deepEqual(Object.keys(projects), await projectFolders(new URL('..', import.meta.url).pathname));
  for (const names of Object.values(projects)) assert.deepEqual(names.filter((name) => !components.includes(name)), []);
});

test('every project with tokens has an up-to-date token page, and a removed project has none', async (t) => {
  const repository = new URL('..', import.meta.url).pathname;
  const root = await mkdtemp(join(tmpdir(), 'token-stories-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const path of ['design-data', 'examples/figma', TOKEN_STORIES]) await cp(join(repository, path), join(root, path), { recursive: true });
  const pages = async (base) => Object.fromEntries(await Promise.all((await stories(join(base, TOKEN_STORIES))).map(async (file) => [file.slice(join(base, TOKEN_STORIES).length + 1).normalize('NFC'), await readFile(file, 'utf8')])));
  const committed = await pages(repository);
  await writeFile(join(root, TOKEN_STORIES, 'Gone.stories.tsx'), '');
  await updateTokenStories(root);
  assert.deepEqual(await pages(root), committed);
  assert.match(committed['test.stories.tsx'], /title: "test\/디자인 토큰"[^]*ColorsStory[^]*SizesStory/);
  assert.match(committed['풀멍.stories.tsx'], /TypographyStory/);
});
