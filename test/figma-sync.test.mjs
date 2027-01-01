import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runSync } from '../.storybook/figma-sync/server.ts';
import { figmaError } from '../scripts/figma/source/api.mjs';
import { readFigmaFile } from '../scripts/figma/source/file.mjs';
import { assertConfig, attention, readAll, syncFigma, syncSummary } from '../scripts/figma/sync.mjs';
import { addTokens, compareTokens, updateTokenSource } from '../scripts/figma/source/tokens.mjs';
import publishFigmaSync from '../scripts/figma/publish-sync.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const fixture = JSON.parse(await read('./fixtures/button-node.json'));
const FILE = 'o87CApWHofYXTisObUnH6X';
const tokenSource = await read('./fixtures/tokens.json');
const rgb = (hex) => Object.fromEntries(['r', 'g', 'b'].map((key, index) => [key, parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255]));
const payloadOf = (page) => ({ document: { id: '0:0', name: 'Document', type: 'DOCUMENT', children: [{ ...page, id: '0:1', name: 'Sample', type: 'CANVAS' }] } });
const primaryOf = (page) => page.children.find((node) => node.id === '2:5');

const sourceOf = (page, project = 'Sample', fileKey = FILE, strict = ['Button/Primary']) =>
  ({ fileKey, strict, payload: payloadOf(page), metadata: { name: 'test', folder_name: project } });

async function temporary(t) {
  const root = await mkdtemp(join(tmpdir(), 'figma-sync-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

async function withTokens(t, projects) {
  const root = await temporary(t);
  for (const [project, source] of Object.entries(projects)) {
    await mkdir(join(root, 'design-data', project), { recursive: true });
    await writeFile(join(root, 'design-data', project, 'tokens.json'), source);
  }
  return {
    root,
    sync: (...sources) => syncFigma({ root, out: 'out', sources }),
    file: (path) => readFile(join(root, path), 'utf8'),
    exists: (path) => access(join(root, path)).then(() => true, () => false),
  };
}

function recolor(page, hex) {
  const visit = (node) => {
    for (const fill of node.fills ?? []) if (fill.boundVariables?.color?.id === 'VariableID:4:3') fill.color = { ...rgb(hex), a: 1 };
    (node.children ?? []).forEach(visit);
  };
  visit(page);
  return page;
}

test('Figma values that match the tokens produce no change', () => {
  assert.deepEqual(compareTokens(JSON.parse(tokenSource), fixture.document, FILE).changes, []);
  assert.equal(updateTokenSource(tokenSource, []), tokenSource);
});

test('a Variable and Auto Layout edit updates tokens and generated CSS together', async (t) => {
  const { sync, file } = await withTokens(t, { Sample: tokenSource });
  const page = structuredClone(fixture.document);
  const primary = primaryOf(page);
  primary.primaryAxisAlignItems = 'MAX';
  for (const node of page.children) {
    node.cornerRadius = 20;
    delete node.rectangleCornerRadii;
  }
  recolor(page, '#112233');
  const [result] = await sync(sourceOf(page));
  assert.deepEqual(result.changes.map(({ name, next }) => [name, next]), [['color.primary', '#112233'], ['radius.button', '20px']]);
  const written = await file('design-data/Sample/tokens.json');
  assert.equal(written, tokenSource.replace('#2563EB', '#112233').replace('"12px"', '"20px"'));
  assert.match(await file('out/Sample/tokens.css'), /--sample__color-primary: #112233;/);
  assert.match(await file(`out/Sample/${FILE}/Sample/ButtonPrimary.css`), /justify-content: flex-end;/);
  assert.match(syncSummary([result], ['a.css']), /`color\.primary`: `#2563EB` → `#112233`/);
});

test('finds a Variable that has no token yet', () => {
  const page = structuredClone(fixture.document);
  primaryOf(page).fills[0].boundVariables.color.id = 'VariableID:9:9';
  const { unregistered, changes } = compareTokens(JSON.parse(tokenSource), page, FILE);
  assert.deepEqual(unregistered.map(({ id, node }) => [id, node]), [['VariableID:9:9', 'Button/Primary (2:5)']]);
  assert.deepEqual(changes, []);
});

test('a Variable that resolves to two values stops with both nodes', () => {
  const page = structuredClone(fixture.document);
  const copy = structuredClone(primaryOf(page));
  copy.id = '99:1';
  copy.fills[0].color = { ...rgb('#000000'), a: 1 };
  page.children.push(copy);
  assert.throws(() => compareTokens(JSON.parse(tokenSource), page, FILE), /color\.primary.*\(2:5\).*\(99:1\).*modes are not supported/);
});

test('a conversion failure names the node and leaves tokens unwritten', async (t) => {
  const { sync, file } = await withTokens(t, { Sample: tokenSource });
  const page = structuredClone(fixture.document);
  primaryOf(page).fills[0].boundVariables = {};
  await assert.rejects(sync(sourceOf(page)), /Sample \/ test: Design validation failed[^]*\(2:5\): fill color/);
  assert.equal(await file('design-data/Sample/tokens.json'), tokenSource);
});

test('two projects with equal names and Variable IDs stay apart', async (t) => {
  const { sync, file } = await withTokens(t, { Sample: tokenSource, 'My Shop': tokenSource.replaceAll(FILE, 'shopFile') });
  const page = () => structuredClone(fixture.document);
  const [sample, shop] = await sync(sourceOf(page()), sourceOf(recolor(page(), '#AA0000'), 'My Shop', 'shopFile'));
  assert.deepEqual(sample.changes, []);
  assert.deepEqual(shop.changes.map(({ name, next }) => [name, next]), [['color.primary', '#AA0000']]);
  assert.equal(await file('design-data/Sample/tokens.json'), tokenSource);
  assert.match(await file('design-data/My Shop/tokens.json'), /#AA0000/);
  assert.match(await file('out/Sample/tokens.css'), /--sample__color-primary: #2563EB;/);
  assert.match(await file('out/My Shop/tokens.css'), /--my-shop__color-primary: #AA0000;/);
  assert.match(await file(`out/Sample/${FILE}/Sample/ButtonPrimary.css`), /\.figma-sample__sample__button-primary \{[^}]*var\(--sample__color-primary\)/);
  const css = await file('out/My Shop/shopFile/Sample/ButtonPrimary.css');
  assert.match(css, /\.figma-my-shop__sample__button-primary \{[^}]*var\(--my-shop__color-primary\)/);
  assert.doesNotMatch(css, /--sample__/);
});

test('a new project needs only its file key, and its Variables become tokens', async (t) => {
  const { sync, file } = await withTokens(t, { Sample: tokenSource });
  const [, shop] = await sync(sourceOf(structuredClone(fixture.document)), sourceOf(structuredClone(fixture.document), 'Shop', 'shopFile', []));
  assert.match(await file('out/Shop/shopFile/Sample/ButtonPrimary.css'), /background-color: var\(--shop__variable-4-3\);/);
  assert.match(await file('out/Shop/tokens.css'), /--shop__variable-4-3: #2563EB;/);
  assert.deepEqual(shop.unregistered, []);
  const token = JSON.parse(await file('design-data/Shop/tokens.json')).variable['4-3'];
  assert.deepEqual([token.$value, token.$extensions.figma], ['#2563EB', { fileKey: 'shopFile', variableId: 'VariableID:4:3' }]);
  assert.match(token.$description, /(?:배경색|글자색)$/);
  assert.match(syncSummary([shop], []), /### 새 토큰[^]*`variable\.4-3` \([^)]+색\): `#2563EB`/);
});

test('files of one project share tokens.css but only match their own Variables', async (t) => {
  const shared = tokenSource.replace('"color": {', '"color": {\n    "second": { "$type": "color", "$value": "#2563EB", "$extensions": { "figma": { "fileKey": "second", "variableId": "VariableID:4:3" } } },');
  const { sync, file } = await withTokens(t, { Sample: shared });
  const other = payloadOf(recolor(structuredClone(fixture.document), '#00AA00'));
  other.document.children[0].name = 'Other';
  await sync(sourceOf(structuredClone(fixture.document)), { ...sourceOf(fixture.document, 'Sample', 'second', []), payload: other });
  const css = await file('out/Sample/tokens.css');
  assert.match(css, /--sample__color-second: #00AA00;/);
  assert.match(css, /--sample__color-primary: #2563EB;/);
  assert.match(await file('out/Sample/second/Other/ButtonPrimary.css'), /var\(--sample__color-second\)/);
});

test('renaming a Figma project moves its tokens and output', async (t) => {
  const { sync, file, exists } = await withTokens(t, { Sample: tokenSource });
  await sync(sourceOf(structuredClone(fixture.document)));
  await sync(sourceOf(structuredClone(fixture.document), 'Shop'));
  assert.equal(await file('design-data/Shop/tokens.json'), tokenSource);
  assert.equal(await exists('design-data/Sample'), false);
  assert.equal(await exists('out/Sample'), false);
  assert.match(await file(`out/Shop/${FILE}/Sample/ButtonPrimary.css`), /var\(--shop__color-primary\)/);
});

test('moving one file out of a project does not take the other files\' tokens', async (t) => {
  const shared = tokenSource.replace(FILE, 'second');
  const { sync, file } = await withTokens(t, { Sample: shared });
  await assert.rejects(sync(sourceOf(structuredClone(fixture.document), 'Shop')), /Move the tokens of .* to design-data\/Shop\/tokens\.json/);
  assert.equal(await file('design-data/Sample/tokens.json'), shared);
});

test('rejects projects that share a CSS prefix, invalid file lists, and tokens without a file', async (t) => {
  const { sync } = await withTokens(t, {});
  await assert.rejects(sync(sourceOf(fixture.document, 'My Shop', 'a'), sourceOf(fixture.document, 'my-shop', 'b')), /same CSS prefix "my-shop"/);
  const others = [{ fileKey: 'b', metadata: { name: 'x', folder_name: 'my-shop' } }];
  await assert.rejects(syncFigma({ root: '/nonexistent', out: 'out', sources: [sourceOf(fixture.document, 'My Shop', 'a')], others }), /same CSS prefix/);
  assert.throws(() => assertConfig({ out: 'out', files: [{ fileKey: 'https://www.figma.com/design/abc' }] }), /not a Figma file key/);
  assert.throws(() => assertConfig({ out: 'out', files: [{ fileKey: 'abc' }, { fileKey: 'abc' }] }), /listed twice/);
  assert.throws(() => assertConfig({ out: 'out', fileKey: 'abc' }), /at least one Figma file/);
  assert.throws(() => compareTokens(JSON.parse(tokenSource.replace(`"fileKey": "${FILE}", `, '')), fixture.document, FILE), /color\.primary .* needs figma\.fileKey/);
});

test('one broken component does not stop the others and keeps its earlier output', async (t) => {
  const { sync, file, exists } = await withTokens(t, { Sample: tokenSource });
  const base = `out/Sample/${FILE}/Sample`;
  const source = (page) => sourceOf(page, 'Sample', FILE, []);
  await sync(source(structuredClone(fixture.document)));
  const before = await file(`${base}/ButtonPrimary.tsx`);
  const page = structuredClone(fixture.document);
  const primary = primaryOf(page);
  primary.interactions = [{ trigger: { type: 'ON_HOVER' }, actions: [{ type: 'NODE' }] }];
  page.children.push({ ...structuredClone(primary), id: '70:1', type: 'INSTANCE', componentId: primary.id });
  const secondary = page.children.find(({ id }) => id === '13:2');
  secondary.children[0].characters = 'New label';
  page.children.push({ ...structuredClone(secondary), id: '70:2' }, { ...structuredClone(secondary), id: '70:3', name: 'State=Hover' });
  const [result] = await sync(source(page));
  assert.deepEqual(result.failures.map(({ node }) => node.id).sort(), ['2:5', '70:2', '70:3']);
  assert.match(result.failures.find(({ node }) => node.id === '70:2').message, /already used by Button\/Secondary \(13:2\)/);
  assert.equal(await file(`${base}/ButtonPrimary.tsx`), before);
  assert.match(await file(`${base}/index.ts`), /ButtonPrimary/);
  assert.match(await file(`${base}/ButtonSecondary.tsx`), /New label/);
  assert.equal(await exists(`${base}/ButtonPrimaryInstance701.tsx`), false);
  assert.deepEqual(result.breaking, []);
  assert.equal(attention([result]), '변환하지 못한 컴포넌트 3개');
  assert.match(syncSummary([result], []), /### 변환하지 못한 컴포넌트[^]*Button\/Primary `2:5`[^]*only one ON_CLICK/);
});

test('reports removed and renamed components, because apps may still use them', async (t) => {
  const { sync } = await withTokens(t, { Sample: tokenSource });
  const source = (page) => sourceOf(page, 'Sample', FILE, []);
  await sync(source(structuredClone(fixture.document)));
  const page = structuredClone(fixture.document);
  page.children = page.children.filter(({ id }) => id !== '13:2');
  primaryOf(page).name = 'Button/Main';
  const [result] = await sync(source(page));
  assert.deepEqual(result.breaking, [
    { component: 'Button/Primary (2:5)', message: 'import 이름이 Sample/ButtonPrimary에서 Sample/ButtonMain(으)로 바뀝니다' },
    { component: 'Button/Secondary (13:2)', message: '컴포넌트가 삭제됩니다' },
  ]);
});

const STYLE_TOKENS = `{
  "color": {
    "brand": { "$type": "color", "$value": "#2563EB", "$extensions": { "figma": { "fileKey": "${FILE}", "styleId": "10:1" } } }
  },
  "typography": {
    "label": { "$type": "typography", "$value": { "fontFamily": "Inter", "fontSize": "16px", "fontWeight": 600, "lineHeight": "20px", "letterSpacing": "0px" }, "$extensions": { "figma": { "fileKey": "${FILE}", "styleId": "10:2" } } }
  }
}
`;

/** The fixture with styles instead of Variables on Button/Primary. */
function styledSource(options = {}) {
  const page = JSON.parse(JSON.stringify(fixture.document), (key, value) => key === 'boundVariables' ? undefined : value);
  const primary = primaryOf(page);
  primary.fills = [{ type: 'SOLID', color: { ...rgb(options.color ?? '#2563EB'), a: 1 } }];
  primary.styles = { fill: '10:1' };
  const [label] = primary.children;
  label.style = { ...label.style, fontFamily: 'Inter', fontSize: options.fontSize ?? 16, fontWeight: 600, lineHeightPx: 20, letterSpacing: 0 };
  label.styles = { text: '10:2', fill: '10:3' };
  const source = sourceOf(page, 'Sample', FILE, []);
  source.payload.styles = {
    '10:1': { name: 'brand', styleType: 'FILL', remote: false },
    '10:2': { name: 'Label', styleType: 'TEXT', remote: false },
    '10:3': { name: 'Library/White', styleType: 'FILL', remote: true },
  };
  return source;
}

test('styles become tokens, and an edit in Figma updates their values', async (t) => {
  const { sync, file } = await withTokens(t, { Sample: STYLE_TOKENS });
  const [same] = await sync(styledSource());
  assert.deepEqual(same.changes, []);
  const css = await file(`out/Sample/${FILE}/Sample/ButtonPrimary.css`);
  assert.match(css, /background-color: var\(--sample__color-brand\);/);
  assert.match(css, /font: var\(--sample__typography-label\);/);
  assert.doesNotMatch(css, /font-(?:family|size|weight):|line-height:/);
  assert.match(await file('out/Sample/tokens.css'), /--sample__typography-label: 600 16px\/20px "Inter", sans-serif;/);

  const [edited] = await sync(styledSource({ color: '#112233', fontSize: 18 }));
  assert.deepEqual(edited.changes.map(({ name }) => name), ['color.brand', 'typography.label']);
  assert.equal(await file('design-data/Sample/tokens.json'), STYLE_TOKENS.replace('#2563EB', '#112233').replace('"16px"', '"18px"'));
  assert.match(syncSummary([edited], []), /`Inter 16px 600 20px 0px` → `Inter 18px 600 20px 0px`/);
});

test('only styles of the file itself are offered as new tokens', () => {
  const { payload } = styledSource();
  const { unregistered } = compareTokens({}, payload.document, FILE, payload.styles);
  assert.deepEqual(unregistered.filter(({ style }) => style).map(({ id, style }) => [id, style]), [['10:1', 'brand'], ['10:2', 'Label']]);
});

/** Only swatches in plain frames, and a component of a library. */
function sourceWithoutComponents() {
  const source = styledSource({ color: '#112233' });
  const [page] = source.payload.document.children;
  const swatch = { ...primaryOf(page), type: 'FRAME' };
  page.children = [swatch, { ...structuredClone(swatch), id: '80:1', name: 'token', type: 'INSTANCE', componentId: '80:9' }];
  source.payload.components = { '80:9': { name: 'token', remote: true } };
  return source;
}

test('a file without its own components only updates tokens', async (t) => {
  const { sync, file, exists } = await withTokens(t, { Sample: STYLE_TOKENS });
  const [result] = await sync(sourceWithoutComponents());
  assert.match(await file('design-data/Sample/tokens.json'), /#112233/);
  assert.equal(await exists('out'), false);
  assert.deepEqual([result.nodes, result.failures], [[], []]);
  // The first components need no other setting, also inside a plain frame.
  const source = styledSource({ color: '#112233' });
  const [page] = source.payload.document.children;
  page.children = [{ ...page, id: '90:1', name: '정리용 배경', type: 'FRAME', fills: [], children: page.children }];
  const [next] = await sync(source);
  assert.deepEqual(next.failures, []);
  assert.ok(await exists(`out/Sample/${FILE}/Sample/ButtonPrimary.tsx`));
  assert.ok(await exists(`out/Sample/${FILE}/Sample/ButtonSecondary.tsx`));
});

test('removing every component in Figma removes the output and reports it', async (t) => {
  const { sync, exists } = await withTokens(t, { Sample: STYLE_TOKENS });
  await sync(styledSource());
  const [result] = await sync(sourceWithoutComponents());
  assert.ok(result.breaking.some(({ component }) => component === 'Button/Primary (2:5)'));
  assert.equal(await exists('out/Sample'), false);
});

test('a file without components keeps the shared tokens.css of its project current', async (t) => {
  const { sync, file } = await withTokens(t, { Sample: STYLE_TOKENS.replace(FILE, 'second') });
  await sync(sourceOf(structuredClone(fixture.document), 'Sample', FILE, []), { ...sourceWithoutComponents(), fileKey: 'second' });
  assert.match(await file('out/Sample/tokens.css'), /--sample__color-brand: #112233;/);
});

test('new styles of a project become tokens named after them', async (t) => {
  const { sync, file } = await withTokens(t, {});
  const source = styledSource();
  source.payload.styles['10:1'].name = 'Primary/500';
  const [first] = await sync(source);
  assert.deepEqual(first.added.map(({ name }) => name), ['color.primary-500', 'typography.label']);
  assert.ok(first.unregistered.every(({ style }) => !style));
  const written = await file('design-data/Sample/tokens.json');
  assert.equal(written, STYLE_TOKENS.replace('"brand"', '"primary-500"'));
  assert.match(await file(`out/Sample/${FILE}/Sample/ButtonPrimary.css`), /var\(--sample__color-primary-500\)/);
  assert.match(syncSummary([first], []), /### 새 토큰[^]*`color\.primary-500` \(Primary\/500\): `#2563EB`/);

  // A registered name stays when the style is renamed in Figma.
  source.payload.styles['10:1'].name = 'Brand/Main';
  const [again] = await sync(source);
  assert.deepEqual([again.added, again.changes], [[], []]);
  assert.equal(await file('design-data/Sample/tokens.json'), written);
});

test('a Variable keeps its token when its value changes, and loses it when it gets a second value', async (t) => {
  const { sync, file } = await withTokens(t, {});
  const page = () => structuredClone(fixture.document);
  await sync(sourceOf(page(), 'Sample', FILE, []));
  const [edited] = await sync(sourceOf(recolor(page(), '#00AA00'), 'Sample', FILE, []));
  assert.deepEqual([edited.added, edited.changes.map(({ name, next }) => [name, next])], [[], [['variable.4-3', '#00AA00']]]);
  const two = page();
  const copy = structuredClone(primaryOf(two));
  copy.id = '99:1';
  copy.name = 'Button/Dark';
  copy.fills[0].color = { ...rgb('#000000'), a: 1 };
  two.children.push(copy);
  const [mixed] = await sync(sourceOf(two, 'Sample', FILE, []));
  assert.deepEqual([mixed.dropped.map(({ name }) => name), mixed.added], [['variable.4-3'], []]);
  assert.equal('4-3' in JSON.parse(await file('design-data/Sample/tokens.json')).variable, false);
  assert.match(await file(`out/Sample/${FILE}/Sample/ButtonDark.css`), /background-color: #000000;/);
  assert.match(syncSummary([mixed], []), /뺀 Variable 토큰[^]*`variable\.4-3`/);
});

test('names Variables after their ID, apart from other files and libraries', () => {
  const variable = (id, extra = {}) => ({ id, type: 'color', value: '#112233', node: 'x (1:1)', place: 'Card의 Title 글자색', ...extra });
  const first = addTokens(null, [variable('VariableID:16:3'), variable('VariableID:abc123/16:4'), variable('VariableID:16:5', { mixed: true })], 'one');
  assert.deepEqual([first.added.map(({ name }) => name), first.left.map(({ id }) => id)], [['variable.16-3'], ['VariableID:abc123/16:4', 'VariableID:16:5']]);
  const second = addTokens(first.source, [variable('VariableID:16:3')], 'two');
  assert.deepEqual(Object.keys(JSON.parse(second.source).variable), ['16-3', '16-3-two']);
});

test('a text layer named after its content does not put the content in a token', () => {
  const text = { id: '1:2', name: '비밀 메모', type: 'TEXT', characters: '비밀 메모', fills: [{ type: 'SOLID', color: rgb('#112233'), boundVariables: { color: { id: 'VariableID:1:9' } } }] };
  const { unregistered } = compareTokens({}, { id: '1:1', name: 'Card', type: 'COMPONENT', children: [text] }, FILE);
  assert.deepEqual(unregistered.map(({ place }) => place), ['Card의 글자 레이어 글자색']);
});

test('adding a style keeps the other lines, and an unclear style is only reported', async () => {
  const style = (id, name, extra = {}) => ({ id, style: name, type: 'color', value: '#112233', node: 'x (1:1)', ...extra });
  const { source, added, left } = addTokens(tokenSource, [style('1:1', 'Primary'), style('1:2', 'New/Red'), style('1:3', 'new red'), style('1:4', 'Mode', { mixed: true }), style('1:5', '//'), ], FILE);
  assert.deepEqual(added.map(({ name }) => name), ['color.new-red']);
  assert.deepEqual(left.map(({ id }) => id), ['1:1', '1:3', '1:4', '1:5']);
  assert.deepEqual(tokenSource.split('\n').filter((line) => !source.includes(line.replace(/,$/, ''))), []);
  for (const project of ['test', '풀멍']) {
    const text = await read(`../design-data/${project}/tokens.json`);
    const lines = new Set(addTokens(text, [style('1:2', 'Zz/New')], FILE).source.split('\n').map((line) => line.replace(/,$/, '')));
    assert.deepEqual(text.split('\n').filter((line) => !lines.has(line.replace(/,$/, ''))), []);
  }
});

test('a failed read says why, for every file', async () => {
  assert.equal(figmaError(403, '{"status":403,"err":"Invalid token"}').message, 'Figma API returned HTTP 403: Invalid token');
  assert.equal(figmaError(403, '{"error":true,"message":"Invalid scope"}').message, 'Figma API returned HTTP 403: Invalid scope');
  assert.equal(figmaError(502, '<html>').message, 'Figma API returned HTTP 502');
  assert.match(figmaError(429, '{"err":"Rate limit exceeded"}', '3600').message, /HTTP 429: Rate limit exceeded\. Try again after \d{4}-\d\d-\d\dT/);
  await assert.rejects(readAll([Promise.reject(new Error('file a')), Promise.resolve(1), Promise.reject(new Error('file b'))]), { message: 'file a\nfile b' });
  assert.deepEqual(await readAll([Promise.resolve(1), 2]), [1, 2]);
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
  assert.deepEqual(await follow({ conclusion: 'success', jobs: [convert] }, { 1: [{ annotation_level: 'warning', title: 'Figma sync', message: '변환하지 못한 컴포넌트 1개' }] }),
    { status: 'unchanged', url: RUN, message: '변환하지 못한 컴포넌트 1개' });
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
      issues: { listForRepo: {}, create: async ({ title, body }) => { issues.push({ number: 8 + issues.length * 2, title, body }); return { data: issues.at(-1) }; } },
      pulls: {
        list: async ({ head }) => ({ data: pulls.filter((pull) => `o:${pull.head}` === head) }),
        create: async (pull) => { const number = 9 + pulls.length * 2; pulls.push({ ...pull, number, html_url: `pr/${number}` }); return { data: pulls.at(-1) }; },
        update: async ({ body }) => { pulls[0].body = body; return { data: pulls[0] }; },
      },
    },
  };
  let count = 0;
  const publish = async (content, added) => {
    const work = join(root, `work${count += 1}`);
    git(root, 'clone', '-q', remote, work);
    await writeFile(join(work, 'design-data/tokens.json'), content);
    return publishFigmaSync({
      github, core: { notice() {} }, paths: ['design-data'], summaryPath, added,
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

  // An added project gets its own issue, branch, and pull request.
  const synced = head();
  assert.equal(await publish('shop', { fileKey: 'abc', projectName: 'My\n@Shop', fileName: 'Web' }), 'pr/11');
  assert.equal(pulls[1].title, 'feat(figma): add My Shop project (#10)');
  assert.equal(git(remote, 'show', '10-figma-add:design-data/tokens.json'), 'shop');
  assert.equal(head(), synced);

  git(seed, 'fetch', '-q'); git(seed, 'checkout', '-q', '8-figma-sync'); git(seed, 'commit', '-q', '--allow-empty', '-m', 'human'); git(seed, 'push', '-q', 'origin', '8-figma-sync');
  const human = head();
  await assert.rejects(publish('three'), /not made by Figma sync/);
  assert.equal(head(), human);
});

test('a Figma file is read again only after it changed', async (t) => {
  const directory = join(await mkdtemp(join(tmpdir(), 'figma-files-')), 'new');
  t.after(() => rm(join(directory, '..'), { recursive: true, force: true }));
  t.mock.method(console, 'log', () => {});
  let file = { name: 'Web', version: '1', last_touched_at: 'a' };
  let reads = 0;
  let fail = false;
  const read = async (url) => {
    if (url.endsWith('/meta')) return { file };
    if (fail) throw new Error('HTTP 429');
    reads += 1;
    return { document: { reads } };
  };
  const load = async (options = { directory }) => (await readFigmaFile('abc', 'token', { read, ...options })).payload.document.reads;

  assert.deepEqual([await load(), await load()], [1, 1]);
  file = { ...file, last_touched_at: 'b' };
  assert.equal(await load(), 2);
  file = { ...file, version: '2' };
  // An outdated copy must not pass for the current design.
  fail = true;
  await assert.rejects(load(), /429/);
  fail = false;
  assert.deepEqual([await load(), await load()], [3, 3]);
  await writeFile(join(directory, 'abc.json'), '{ broken');
  assert.deepEqual([await load(), await load()], [4, 4]);
  // GitHub Actions has no directory.
  assert.deepEqual([await load({ directory: null }), await load({ directory: null })], [5, 6]);
  assert.doesNotMatch(await readFile(join(directory, 'abc.json'), 'utf8'), /token/);
  // Without a version there is nothing to compare.
  file = { name: 'Web' };
  assert.deepEqual([await load(), await load()], [7, 8]);
});
