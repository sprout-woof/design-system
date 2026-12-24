import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { matchTokens, resolveColors, tokenColors } from '../scripts/react-library/colors.mjs';
import { addComponents, listComponents } from '../scripts/react-library/library.mjs';
import { saveColors, updateProjects } from '../scripts/react-library/projects.mjs';
import { publishLibrary } from '../scripts/react-library/publish.mjs';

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

test('a project stores only the colors it changes', async (t) => {
  const { root, options, file } = await workspace(t);
  await writeFile(join(root, 'examples/react/theme.css'), ':root {\n  --radius: 1rem;\n  --primary: black;\n  --primary-foreground: white;\n  --border: gray;\n}\n');
  await mkdir(join(root, 'examples/figma/shop/key/Page'), { recursive: true });
  await writeFile(join(root, 'examples/figma/shop/key/Page/manifest.json'), JSON.stringify([{ project_name: 'shop/kr' }]));
  await mkdir(join(root, 'design-data/shop'), { recursive: true });
  await writeFile(join(root, 'design-data/shop/tokens.json'), JSON.stringify({ color: { primary: { $value: '#2563EB' } } }));

  // A new project shows the original colors, so it stores none.
  await updateProjects(root);
  assert.match(await file('projects/shop/React.stories.tsx'), /withProject\("shop"\)/);
  await assert.rejects(file('projects/shop/colors.json'), /ENOENT/);

  await saveColors('shop', { border: '#00ff00', primary: '{color.primary}' }, { root });
  assert.equal(await file('projects/shop/colors.json'), '{\n  "primary": "{color.primary}",\n  "border": "#00ff00"\n}\n');
  assert.match(await file('projects/shop/React.stories.tsx'), /title: "shop／kr\/React"/);
  await addComponents(['dialog'], options);
  assert.match(await file('projects/shop/React.stories.tsx'), /export const Dialog: Story = \{ render: DialogExample\.render \}/);

  await assert.rejects(saveColors('../shop', {}, { root }), /없는 프로젝트/);
  await assert.rejects(saveColors('shop', { other: '#000000' }, { root }), /없는 색/);
  await assert.rejects(saveColors('shop', { primary: 'red' }, { root }), /쓸 수 없는/);
  await assert.rejects(saveColors('shop', { primary: '{color.gone}' }, { root }), /쓸 수 없는/);
});

test('linked colors follow their token, and fall back to the original without it', () => {
  const tokens = tokenColors({ color: { primary: { $value: '#2563EB' }, onPrimary: { $value: '#FFFFFF' } } });
  assert.deepEqual(matchTokens(['primary', 'primary-foreground', 'border'], tokens), { primary: '{color.primary}', 'primary-foreground': '{color.onPrimary}' });
  assert.deepEqual(resolveColors({ primary: '{color.primary}', border: '#00ff00', ring: '{color.gone}' }, tokens), { primary: '#2563eb', border: '#00ff00' });
});

test('uploads only the React components and leaves the working copy alone', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'react-publish-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = join(directory, 'work');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  execFileSync('git', ['init', '--quiet', '--bare', '--initial-branch=main', join(directory, 'origin.git')]);
  await mkdir(join(root, 'examples/react'), { recursive: true });
  git('init', '--quiet', '--initial-branch=main');
  for (const [key, value] of [['user.name', 'Test'], ['user.email', 'test@example.com'], ['commit.gpgsign', 'false']]) git('config', key, value);
  git('remote', 'add', 'origin', join(directory, 'origin.git'));
  await writeFile(join(root, 'package.json'), '{ "name": "x", "devDependencies": {} }\n');
  await writeFile(join(root, 'pnpm-lock.yaml'), 'lock\n');
  await writeFile(join(root, 'examples/react/theme.css'), 'old\n');
  await writeFile(join(root, 'other.txt'), 'old\n');
  git('add', '.');
  git('commit', '--quiet', '-m', 'first');
  git('push', '--quiet', 'origin', 'main');

  const calls = [];
  let issues = [];
  let pulls = [];
  const gh = async ([kind, action]) => {
    calls.push(`${kind} ${action}`);
    if (action === 'list') return JSON.stringify(kind === 'issue' ? issues : pulls);
    if (kind === 'issue') { issues = [{ number: 7, title: 'React 컴포넌트 변경 반영' }]; return 'https://github.com/o/r/issues/7'; }
    pulls = [{ url: 'https://github.com/o/r/pull/8' }];
    return pulls[0].url;
  };
  const publish = () => publishLibrary({ repository: 'o/r', root, gh });
  assert.equal(await publish(), null);
  assert.deepEqual(calls, []);

  await writeFile(join(root, 'examples/react/theme.css'), 'new\n');
  await writeFile(join(root, 'examples/react/added.tsx'), 'added\n');
  await writeFile(join(root, 'other.txt'), 'mine\n');
  git('add', 'other.txt');
  const before = [git('status', '--porcelain'), git('rev-parse', 'HEAD')];
  assert.equal(await publish(), 'https://github.com/o/r/pull/8');
  assert.deepEqual([git('status', '--porcelain'), git('rev-parse', 'HEAD')], before);
  assert.equal(git('diff', '--name-only', 'origin/main', 'origin/7-react-library'), 'examples/react/added.tsx\nexamples/react/theme.css');

  // A second upload replaces the commit and keeps the pull request.
  await writeFile(join(root, 'examples/react/theme.css'), 'newer\n');
  await publish();
  git('fetch', '--quiet', 'origin');
  assert.equal(git('show', 'origin/7-react-library:examples/react/theme.css'), 'newer');
  assert.equal(git('rev-list', '--count', 'origin/main..origin/7-react-library'), '1');
  assert.equal(calls.filter((call) => call === 'pr create').length, 1);

  await writeFile(join(root, 'package.json'), '{ "name": "changed", "devDependencies": {} }\n');
  await assert.rejects(publish(), /관계없는 변경/);
});
