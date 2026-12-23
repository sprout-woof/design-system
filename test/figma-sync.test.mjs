import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runSync } from '../.storybook/figma-sync/server.ts';
import { syncFigma, syncSummary } from '../scripts/figma-sync.mjs';
import { compareTokens, updateTokenSource } from '../scripts/figma/tokens.mjs';
import publishFigmaSync from '../scripts/publish-figma-sync.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const fixture = JSON.parse(await read('./fixtures/button-node.json'));
const tokenSource = await read('../design-data/tokens.json');
const rgb = (hex) => Object.fromEntries(['r', 'g', 'b'].map((key, index) => [key, parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255]));
const payloadOf = (page) => ({ document: { id: '0:0', name: 'Document', type: 'DOCUMENT', children: [{ ...page, id: '0:1', name: 'Sample', type: 'CANVAS' }] } });
const primaryOf = (page) => page.children.find((node) => node.id === '2:5');

async function temporary(t) {
  const root = await mkdtemp(join(tmpdir(), 'figma-sync-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('Figma values that match the tokens produce no change', () => {
  assert.deepEqual(compareTokens(JSON.parse(tokenSource), fixture.document).changes, []);
  assert.equal(updateTokenSource(tokenSource, []), tokenSource);
});

test('a Variable and Auto Layout edit updates tokens and generated CSS together', async (t) => {
  const root = await temporary(t);
  await mkdir(join(root, 'design-data'));
  await writeFile(join(root, 'design-data/tokens.json'), tokenSource);
  const page = structuredClone(fixture.document);
  const primary = primaryOf(page);
  primary.primaryAxisAlignItems = 'MAX';
  for (const node of page.children) {
    node.cornerRadius = 20;
    delete node.rectangleCornerRadii;
  }
  const recolor = (node) => {
    for (const fill of node.fills ?? []) if (fill.boundVariables?.color?.id === 'VariableID:4:3') fill.color = { ...rgb('#112233'), a: 1 };
    (node.children ?? []).forEach(recolor);
  };
  recolor(page);
  const config = { fileKey: 'file123', projectName: 'Sample', targets: [{ out: 'out', node: '0:1', name: 'Button/Primary' }] };
  const result = await syncFigma({ root, config, payload: payloadOf(page), metadata: { name: 'test' } });
  assert.deepEqual(result.changes.map(({ name, next }) => [name, next]), [['color.primary', '#112233'], ['radius.button', '20px']]);
  const written = await readFile(join(root, 'design-data/tokens.json'), 'utf8');
  assert.equal(written, tokenSource.replace('#2563EB', '#112233').replace('"12px"', '"20px"'));
  assert.match(await readFile(join(root, 'out/Sample/file123/tokens.css'), 'utf8'), /--sprout-color-primary: #112233;/);
  assert.match(await readFile(join(root, 'out/Sample/file123/Sample/ButtonPrimary.css'), 'utf8'), /justify-content: flex-end;/);
  assert.match(syncSummary(result, ['a.css'], 'file123'), /`color\.primary`: `#2563EB` → `#112233`/);
});

test('unregistered Variables and fixed colors are reported instead of becoming tokens', () => {
  const page = structuredClone(fixture.document);
  primaryOf(page).fills[0].boundVariables.color.id = 'VariableID:9:9';
  const { unregistered, changes } = compareTokens(JSON.parse(tokenSource), page);
  assert.deepEqual(unregistered.map(({ variableId, node }) => [variableId, node]), [['VariableID:9:9', 'Button/Primary (2:5)']]);
  assert.deepEqual(changes, []);
});

test('a Variable that resolves to two values stops with both nodes', () => {
  const page = structuredClone(fixture.document);
  const copy = structuredClone(primaryOf(page));
  copy.id = '99:1';
  copy.fills[0].color = { ...rgb('#000000'), a: 1 };
  page.children.push(copy);
  assert.throws(() => compareTokens(JSON.parse(tokenSource), page), /color\.primary.*\(2:5\).*\(99:1\).*modes are not supported/);
});

test('a conversion failure names the target and leaves tokens unwritten', async (t) => {
  const root = await temporary(t);
  await mkdir(join(root, 'design-data'));
  await writeFile(join(root, 'design-data/tokens.json'), tokenSource);
  const page = structuredClone(fixture.document);
  primaryOf(page).fills[0].boundVariables = {};
  const config = { fileKey: 'file123', projectName: 'Sample', targets: [{ out: 'out', nodes: ['2:5'], strict: true }] };
  await assert.rejects(syncFigma({ root, config, payload: payloadOf(page), metadata: { name: 'test' } }), /out: Design validation failed[^]*\(2:5\): fill color/);
  assert.equal(await readFile(join(root, 'design-data/tokens.json'), 'utf8'), tokenSource);
});

const RUN = 'https://github.com/sprout-woof/design-system/actions/runs/42';
async function follow(view, annotations = {}) {
  const states = [];
  await runSync(async (args) => {
    if (args[0] === 'workflow') return RUN;
    if (args[0] === 'run') return JSON.stringify({ status: 'completed', ...view });
    return JSON.stringify(annotations[args[1].match(/check-runs\/(\d+)/)[1]] ?? []);
  }, (state) => states.push(state), 0);
  assert.equal(states[0].status, 'running');
  return states.at(-1);
}

test('the Storybook button reports the pull request, no change, and the failing node', async () => {
  const convert = { databaseId: 1, name: 'convert', conclusion: 'success' };
  assert.deepEqual(await follow({ conclusion: 'success', jobs: [convert, { databaseId: 2, name: 'pull-request', conclusion: 'success' }] },
    { 2: [{ annotation_level: 'notice', title: 'Figma sync PR', message: 'https://github.com/pr/1' }] }), { status: 'opened', url: 'https://github.com/pr/1' });
  assert.deepEqual(await follow({ conclusion: 'success', jobs: [convert, { databaseId: 2, name: 'pull-request', conclusion: 'skipped' }] }), { status: 'unchanged', url: RUN });
  assert.deepEqual(await follow({ conclusion: 'failure', jobs: [{ ...convert, conclusion: 'failure' }] },
    { 1: [{ annotation_level: 'failure', title: null, message: 'Process completed with exit code 1.' }, { annotation_level: 'failure', title: 'Figma sync', message: 'Button (2:5): fill color' }] }),
  { status: 'failed', message: 'Button (2:5): fill color', url: RUN });
});

test('the Storybook button explains a missing GitHub CLI', async () => {
  const states = [];
  await runSync(async () => { throw Object.assign(new Error('spawn gh'), { code: 'ENOENT' }); }, (state) => states.push(state), 0);
  assert.match(states.at(-1).message, /gh auth login/);
});

test('repeated syncs update one pull request and never replace human commits', async (t) => {
  const root = await temporary(t);
  const remote = join(root, 'remote.git');
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=dev', '-c', 'user.email=dev@example.com', '-c', 'core.hooksPath=/dev/null', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  git(root, 'init', '-q', '--bare', '-b', 'main', remote);
  const seed = join(root, 'seed');
  git(root, 'clone', '-q', remote, seed);
  git(seed, 'checkout', '-q', '-b', 'main');
  await mkdir(join(seed, 'design-data'));
  await writeFile(join(seed, 'design-data/tokens.json'), 'old');
  git(seed, 'add', '.'); git(seed, 'commit', '-qm', 'base'); git(seed, 'push', '-q', 'origin', 'main');
  const summaryPath = join(root, 'summary.md');
  await writeFile(summaryPath, 'summary');

  const issues = []; const pulls = [];
  const github = {
    paginate: async () => issues,
    rest: {
      issues: { listForRepo: {}, create: async ({ title, body }) => { issues.push({ number: 8, title, body }); return { data: issues[0] }; } },
      pulls: {
        list: async ({ head }) => ({ data: pulls.filter((pull) => `o:${pull.head}` === head) }),
        create: async (pull) => { pulls.push({ ...pull, number: 9, html_url: 'pr/9' }); return { data: pulls[0] }; },
        update: async ({ body }) => { pulls[0].body = body; return { data: pulls[0] }; },
      },
    },
  };
  let count = 0;
  const publish = async (content) => {
    const work = join(root, `work${count += 1}`);
    git(root, 'clone', '-q', remote, work);
    await writeFile(join(work, 'design-data/tokens.json'), content);
    return publishFigmaSync({
      github, core: { notice() {} }, paths: ['design-data'], summaryPath,
      context: { repo: { owner: 'o', repo: 'r' }, payload: { repository: { default_branch: 'main' } }, serverUrl: 'https://github.com', runId: 1 },
      exec: { getExecOutput: async (command, args) => ({ stdout: execFileSync(command, args, { cwd: work, encoding: 'utf8', stdio: 'pipe' }) }) },
    });
  };
  const head = () => git(remote, 'rev-parse', '8-figma-sync');

  assert.equal(await publish('one'), 'pr/9');
  assert.equal(git(remote, 'show', '8-figma-sync:design-data/tokens.json'), 'one');
  assert.match(pulls[0].body, /Closes #8/);
  assert.match(git(remote, 'log', '-1', '--format=%s', '8-figma-sync'), /^feat\(figma\): .+ \(#8\)$/);
  const first = head();
  await publish('one');
  assert.equal(head(), first);
  await publish('two');
  assert.equal(git(remote, 'show', '8-figma-sync:design-data/tokens.json'), 'two');
  assert.equal(git(remote, 'rev-list', '--count', 'main..8-figma-sync'), '1');
  assert.equal(issues.length, 1); assert.equal(pulls.length, 1);

  git(seed, 'fetch', '-q'); git(seed, 'checkout', '-q', '8-figma-sync'); git(seed, 'commit', '-q', '--allow-empty', '-m', 'human'); git(seed, 'push', '-q', 'origin', '8-figma-sync');
  const human = head();
  await assert.rejects(publish('three'), /not made by Figma sync/);
  assert.equal(head(), human);
});
