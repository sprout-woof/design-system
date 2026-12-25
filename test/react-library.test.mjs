import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { addIssue, createPatch, isEmpty, mergePatch, parseRequest, requestIssue } from '../scripts/react-library/changes.mjs';
import { addComponents, listComponents } from '../scripts/react-library/library.mjs';
import { matchTokens, mergedParts, overridesCss, tokenColors } from '../scripts/react-library/overrides.mjs';
import { partSelector } from '../scripts/react-library/parts.mjs';
import { addInstance, applyChanges, removeInstance, renameInstance, saveOverrides, updateProjects } from '../scripts/react-library/projects.mjs';
import publishRequest, { mayChange } from '../scripts/react-library/publish-request.mjs';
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
  await mkdir(join(root, 'design-data/shop'), { recursive: true });
  await writeFile(join(root, 'package.json'), JSON.stringify({ devDependencies: { cn: '1', '@storybook/react-vite': '1' } }));
  await writeFile(join(root, 'examples/react/library.json'), JSON.stringify({ components: [] }));
  const installed = [];
  return { root, installed, options: { root, read, install: async (specs) => { installed.push(...specs); } }, file: (path) => readFile(join(root, 'examples/react', path), 'utf8') };
}

test('adds a component with what it uses, its example and only the missing packages', async (t) => {
  const { options, installed, file } = await workspace(t);
  assert.deepEqual(await addComponents('shop', ['dialog'], options), ['dialog']);
  assert.deepEqual(installed, ['radix-ui@^1']);
  assert.match(await file('ui/dialog.tsx'), /from "\.\.\/ui\/button"/);
  assert.match(await file('ui/button.tsx'), /from "cn"/);
  assert.match(await file('demos/dialog.tsx'), /from "\.\.\/ui\/dialog"/);
  assert.match(await file('Dialog.stories.tsx'), /title: 'React\/Dialog'/);
  assert.deepEqual(JSON.parse(await file('library.json')), { components: ['dialog'], defaults: [], projects: { shop: ['dialog'] } });
  assert.deepEqual((await listComponents('shop', options)).filter(({ added }) => added).map(({ name }) => name), ['dialog']);
  assert.deepEqual(await addComponents('shop', ['dialog'], options), []);
});

test('keeps files that were edited and wraps an example in its provider', async (t) => {
  const { root, options, file } = await workspace(t);
  await writeFile(join(root, 'examples/react/ui/tooltip.tsx'), 'edited');
  await addComponents('shop', ['tooltip'], options);
  assert.equal(await file('ui/tooltip.tsx'), 'edited');
  assert.match(await file('Tooltip.stories.tsx'), /<TooltipProvider><Demo \/><\/TooltipProvider>/);
});

test('each project has its own components, and they share one copy of the code', async (t) => {
  const { root, options, installed, file } = await workspace(t);
  await mkdir(join(root, 'examples/figma/blog'), { recursive: true });
  await addComponents('shop', ['dialog'], options);
  await assert.rejects(file('projects/blog/Dialog/Dialog.stories.tsx'), /ENOENT/);
  await assert.rejects(addInstance('blog', 'Dialog', 'x', { root }), /없는 컴포넌트/);

  // The code is already here, so nothing is copied or installed again.
  await writeFile(join(root, 'examples/react/ui/dialog.tsx'), 'edited');
  assert.deepEqual(await addComponents('blog', ['dialog', 'tooltip'], options), ['dialog', 'tooltip']);
  assert.equal(await file('ui/dialog.tsx'), 'edited');
  assert.deepEqual(installed, ['radix-ui@^1']);
  assert.match(await file('projects/blog/Dialog/Dialog.stories.tsx'), /title: "blog\/React\/Dialog"/);
  assert.deepEqual(JSON.parse(await file('library.json')).projects, { blog: ['dialog', 'tooltip'], shop: ['dialog'] });

  // A new project starts with the defaults only, not with what other projects added.
  await writeFile(join(root, 'examples/react/library.json'), JSON.stringify({ ...JSON.parse(await file('library.json')), defaults: ['dialog'] }));
  await mkdir(join(root, 'design-data/new'));
  await updateProjects(root);
  assert.deepEqual(JSON.parse(await file('library.json')).projects.new, ['dialog']);
  assert.match(await file('projects/new/Dialog/Dialog.stories.tsx'), /new\/React\/Dialog/);
  await assert.rejects(file('projects/new/Tooltip/Tooltip.stories.tsx'), /ENOENT/);
  await assert.rejects(addComponents('gone', ['dialog'], options), /없는 프로젝트/);
});

test('writes and installs nothing when a component cannot be used', async (t) => {
  const { options, installed, file } = await workspace(t);
  await assert.rejects(addComponents('shop', ['../x'], options), /추가할 수 없습니다/);
  await assert.rejects(addComponents('shop', ['chart'], options), /추가할 수 없습니다/);
  await assert.rejects(addComponents('shop', ['link'], options), /"next"/);
  await assert.rejects(addComponents('shop', ['odd'], options), /올바른 패키지 이름/);
  assert.deepEqual(installed, []);
  await assert.rejects(file('ui/link.tsx'), /ENOENT/);
});

test('every component links to its docs, and to an example when the site has one', async (t) => {
  const { options } = await workspace(t);
  const list = await listComponents('shop', { ...options, read: async () => [{ name: 'dialog' }, { name: 'sidebar' }] });
  assert.deepEqual(list.map(({ docs, preview }) => [docs, preview]), [
    ['https://ui.shadcn.com/docs/components/radix/dialog', 'https://ui.shadcn.com/view/new-york-v4/dialog-demo'],
    ['https://ui.shadcn.com/docs/components/radix/sidebar', null],
  ]);
});

test('a project stores only what it changes', async (t) => {
  const { root, options, file } = await workspace(t);
  await writeFile(join(root, 'examples/react/theme.css'), ':root {\n  --radius: 1rem;\n  --primary: black;\n  --primary-foreground: white;\n  --border: gray;\n}\n');
  await mkdir(join(root, 'examples/figma/shop/key/Page'), { recursive: true });
  await writeFile(join(root, 'examples/figma/shop/key/Page/manifest.json'), JSON.stringify([{ project_name: 'shop/kr' }]));
  await mkdir(join(root, 'design-data/shop'), { recursive: true });
  await writeFile(join(root, 'design-data/shop/tokens.json'), JSON.stringify({ color: { primary: { $value: '#2563EB' } } }));

  // A new project shows the original look, so it stores none.
  await addComponents('shop', ['dialog'], options);
  assert.match(await file('projects/shop/Dialog/Dialog.stories.tsx'), /title: "shop／kr\/React\/Dialog"[^]*withProject\("shop", 'Dialog'\)[^]*Original: StoryObj = \{ render: Example\.render, play: Example\.play \}/);
  await updateProjects(root);
  await assert.rejects(file('projects/shop/theme.json'), /ENOENT/);

  await saveOverrides('shop', { theme: { border: '#00ff00', primary: '{color.primary}' }, components: { Dialog: { 'dialog-title': { size: '20px', text: '#112233' }, 'dialog-close': {} } } }, { root });
  const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
  assert.equal(await file('projects/shop/theme.json'), json({ primary: '{color.primary}', border: '#00ff00' }));
  assert.equal(await file('projects/shop/Dialog/overrides.json'), json({ 'dialog-title': { text: '#112233', size: '20px' } }));
  // Back to the original: nothing is left behind.
  await saveOverrides('shop', { components: { Dialog: { 'dialog-title': {} } } }, { root });
  await assert.rejects(file('projects/shop/theme.json'), /ENOENT/);
  await assert.rejects(file('projects/shop/Dialog/overrides.json'), /ENOENT/);

  await assert.rejects(saveOverrides('../shop', {}, { root }), /없는 프로젝트/);
  for (const [overrides, message] of [
    [{ theme: { other: '#000000' } }, /없는 색/],
    [{ theme: { primary: 'red' } }, /쓸 수 없는/],
    [{ theme: { primary: '{color.gone}' } }, /쓸 수 없는/],
    [{ theme: { font: 'Inter"; color: red' } }, /쓸 수 없는/],
    [{ components: { '../Dialog': {} } }, /없는 컴포넌트/],
    [{ components: { Dialog: { 'x"] *': { text: '#000000' } } } }, /없는 부분/],
    [{ components: { Dialog: { button: { size: '1em' } } } }, /쓸 수 없는/],
    [{ components: { Dialog: { button: { margin: '1px' } } } }, /쓸 수 없는/],
  ]) await assert.rejects(saveOverrides('shop', overrides, { root }), message);
});

test('linked colors follow their token, and fall back to the original without it', () => {
  const tokens = tokenColors({ color: { primary: { $value: '#2563EB' }, onPrimary: { $value: '#FFFFFF' } } });
  assert.deepEqual(matchTokens(['primary', 'primary-foreground', 'border'], tokens), { primary: '{color.primary}', 'primary-foreground': '{color.onPrimary}' });
  const css = overridesCss({ theme: { primary: '{color.primary}', ring: '{color.gone}', font: 'Inter' }, components: { Dialog: { 'button:outline': { text: '{color.primary}', border: '{color.gone}', weight: '700' } }, Alert: { alert: { size: '99px' } } } }, 'Dialog', tokens);
  assert.match(css, /--primary: #2563eb;/);
  assert.match(css, /font-family: "Inter", sans-serif/);
  assert.match(css, /\[data-slot="button"\]\[data-variant="outline"\] \{ color: #2563eb !important; \}/);
  assert.match(css, /font-weight: 700/);
  assert.doesNotMatch(css, /ring|border-color|undefined|99px/);
});

test('an instance stores only what differs from its component', async (t) => {
  const { root, options, file } = await workspace(t);
  await writeFile(join(root, 'examples/react/theme.css'), ':root {\n  --primary: black;\n}\n');
  await mkdir(join(root, 'examples/figma/shop'), { recursive: true });
  await addComponents('shop', ['dialog'], options);
  const stories = () => file('projects/shop/Dialog/Dialog.stories.tsx');

  assert.equal(await addInstance('shop', 'Dialog', '  삭제  확인 ', { root }), 'instance-1');
  assert.equal(await addInstance('shop', 'Dialog', '"quoted"', { root }), 'instance-2');
  assert.match(await stories(), /Instance1: StoryObj = \{ name: "삭제 확인",.*reactInstance: 'instance-1'/);
  assert.match(await stories(), /name: "\\"quoted\\""/);

  await saveOverrides('shop', { components: { 'Dialog/instance-1': { 'dialog-title': { text: '#dc2626' } } } }, { root });
  await renameInstance('shop', 'Dialog', 'instance-1', '삭제', { root });
  assert.deepEqual(JSON.parse(await file('projects/shop/Dialog/instances/instance-1.json')), { name: '삭제', parts: { 'dialog-title': { text: '#dc2626' } } });
  // Without changes the instance itself stays.
  await saveOverrides('shop', { components: { 'Dialog/instance-1': {} } }, { root });
  assert.deepEqual(JSON.parse(await file('projects/shop/Dialog/instances/instance-1.json')), { name: '삭제', parts: {} });

  for (const name of ['', 'original', '삭제', 'x'.repeat(41)]) await assert.rejects(addInstance('shop', 'Dialog', name, { root }), /이름/);
  await assert.rejects(removeInstance('shop', 'Dialog', '../overrides', { root }), /없습니다/);
  await assert.rejects(saveOverrides('shop', { components: { 'Dialog/instance-9': {} } }, { root }), /없습니다/);
  await removeInstance('shop', 'Dialog', 'instance-1', { root });
  assert.doesNotMatch(await stories(), /Instance1/);
  await assert.rejects(file('projects/shop/Dialog/instances/instance-1.json'), /ENOENT/);
});

test('an instance follows its component where it has no value of its own', () => {
  const components = { Dialog: { title: { text: '#111111', size: '20px' }, close: { text: '#222222' } }, 'Dialog/instance-1': { title: { text: '#333333' } } };
  assert.deepEqual(mergedParts(components, 'Dialog/instance-1'), { title: { text: '#333333', size: '20px' }, close: { text: '#222222' } });
  assert.deepEqual(mergedParts(components, 'Dialog'), components.Dialog);
  assert.match(overridesCss({ components }, 'Dialog/instance-1', {}, 'shop--instance-1'), /\[data-react-story="shop--instance-1"\]/);
});

test('a variant that is only a class is a part of its own', () => {
  assert.match(partSelector('alert-title'), /:not\(.*\.text-destructive \*\)$/);
  assert.match(partSelector('alert-title:destructive'), /:is\(.*\.text-destructive \*\)\)$/);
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

test('changes made on the published site reach the files through an issue', async (t) => {
  const { root, options, file } = await workspace(t);
  await writeFile(join(root, 'examples/react/theme.css'), ':root {\n  --primary: black;\n  --border: gray;\n}\n');
  await mkdir(join(root, 'examples/figma/shop'), { recursive: true });
  await addComponents('shop', ['dialog'], options);
  await addInstance('shop', 'Dialog', 'old', { root });
  await addInstance('shop', 'Dialog', 'gone', { root });
  await saveOverrides('shop', { theme: { primary: '#111111' }, components: { Dialog: { 'dialog-title': { text: '#222222', size: '20px' } } } }, { root });

  const saved = { theme: { primary: '#111111' }, components: { Dialog: { 'dialog-title': { text: '#222222', size: '20px' } }, 'Dialog/instance-1': {} }, instances: { 'Dialog/instance-1': 'old', 'Dialog/instance-2': 'gone' } };
  const next = { theme: { border: '#333333' }, components: { Dialog: { 'dialog-title': { size: '20px' } }, 'Dialog/instance-1': {}, 'Dialog/new-x': { 'dialog-title': { text: '#dc2626' } } }, instances: { 'Dialog/instance-1': 'new', 'Dialog/new-x': 'old' } };
  const patch = createPatch(saved, next);
  assert.deepEqual(mergePatch(saved, patch), next);
  assert.ok(isEmpty(createPatch(next, mergePatch(next, patch))));

  const { url, pasted } = requestIssue('o/r', 'shop', patch);
  assert.equal(pasted, false);
  const request = parseRequest(new URL(url).searchParams.get('body').replaceAll('\n', '\r\n'));
  assert.deepEqual(request, { project: 'shop', changes: patch });
  await applyChanges(request.project, request.changes, { root });
  const json = async (path) => JSON.parse(await file(`projects/shop/${path}`));
  assert.deepEqual(await json('theme.json'), { border: '#333333' });
  assert.deepEqual(await json('Dialog/overrides.json'), { 'dialog-title': { size: '20px' } });
  assert.deepEqual(await json('Dialog/instances/instance-1.json'), { name: 'new', parts: {} });
  await applyChanges('shop', { components: { Dialog: null } }, { root });
  await assert.rejects(json('Dialog/overrides.json'), /ENOENT/);
  const stories = await file('projects/shop/Dialog/Dialog.stories.tsx');
  assert.match(stories, /name: "old"/);
  assert.doesNotMatch(stories, /"gone"/);

  await assert.rejects(applyChanges('../shop', {}, { root }), /없는 프로젝트/);
  await assert.rejects(applyChanges('shop', { instances: { '../x/new-1': 'a' } }, { root }), /없는 컴포넌트/);
  await assert.rejects(applyChanges('shop', { components: { 'Dialog/../../x': { a: { text: '#000000' } } } }, { root }), /없습니다/);
  await assert.rejects(applyChanges('shop', { theme: { primary: 'url(x)' } }, { root }), /쓸 수 없는/);
  assert.throws(() => parseRequest('hello'), /json/);
  assert.ok(requestIssue('o/r', 'shop', { theme: { font: '가'.repeat(3000) } }).pasted);
});

test('components chosen on the published site reach the project through an issue', async (t) => {
  const { options, file } = await workspace(t);
  const url = new URL(addIssue('o/r', 'shop', ['dialog', 'tooltip']));
  assert.equal(url.searchParams.get('title'), 'React 추가: shop');
  const { project, add } = parseRequest(url.searchParams.get('body').replaceAll('\n', '\r\n'));
  await addComponents(project, add, options);
  assert.deepEqual(JSON.parse(await file('library.json')).projects.shop, ['dialog', 'tooltip']);
  for (const wrong of [[], ['dialog', 1], 'dialog']) assert.throws(() => parseRequest(`\`\`\`json\n${JSON.stringify({ project, add: wrong })}\n\`\`\``), /형식/);
});

test('only people who can write to the repository get a pull request from an issue', async () => {
  const context = { repo: { owner: 'o', repo: 'r' }, payload: { issue: { number: 7, body: '```json\n{"project":"shop","changes":{}}\n```', user: { login: 'someone' } }, repository: { default_branch: 'main' } } };
  const level = (permission) => ({ rest: { repos: { getCollaboratorPermissionLevel: async () => ({ data: { permission } }) } } });
  assert.deepEqual(await Promise.all(['admin', 'write', 'read', 'none'].map((permission) => mayChange({ github: level(permission), context }))), [true, true, false, false]);

  const calls = [];
  const exec = { getExecOutput: async (_, args) => { calls.push(args.join(' ')); return { stdout: args.includes('--name-only') ? 'examples/react/projects/shop/theme.json\n' : '' }; } };
  const comments = [];
  const started = [];
  const github = { rest: {
    actions: { createWorkflowDispatch: async ({ workflow_id, ref }) => started.push(`${workflow_id} ${ref}`) },
    issues: { createComment: async ({ body }) => comments.push(body) },
    pulls: { list: async () => ({ data: [] }), create: async (pull) => { assert.match(pull.body, /Closes #7/); assert.equal(pull.head, '7-react-changes'); return { data: { number: 8, html_url: 'pull' } }; } },
  } };
  assert.equal(await publishRequest({ github, context, exec }), 'pull');
  assert.ok(calls.includes('push --force origin HEAD:refs/heads/7-react-changes'));
  assert.deepEqual(started, ['validate.yml 7-react-changes']);
  assert.match(comments[0], /#8/);
  assert.ok(calls.includes('add --all -- examples/react/projects'));

  // Added components bring their code and packages.
  context.payload.issue.body = new URL(addIssue('o/r', 'shop', ['badge'])).searchParams.get('body');
  await publishRequest({ github, context, exec });
  assert.ok(calls.includes('add --all -- examples/react package.json pnpm-lock.yaml'));
  assert.ok(calls.includes('commit -m feat(react): add React components (#7)'));
});
