import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { ADD, FILES, LIST, STATE } from '../.storybook/figma-sync/constants.ts';
import { listFiles, parseAddress } from '../.storybook/figma-sync/projects.ts';
import { registerFigmaSync } from '../.storybook/figma-sync/server.ts';
import { addFile } from '../scripts/figma-sync.mjs';

const registered = async () => ['known'];
const TEAM = 'https://www.figma.com/files/181/team/1535/My-Team';

test('reads team and design file addresses and rejects others', () => {
  assert.deepEqual(parseAddress(TEAM), { teamId: '1535' });
  assert.deepEqual(parseAddress(' https://www.figma.com/files/team/1535 '), { teamId: '1535' });
  assert.deepEqual(parseAddress('https://www.figma.com/design/abcDEF12/Shop?node-id=0-1'), { fileKey: 'abcDEF12' });
  for (const address of ['', 'abc', 'https://example.com/design/abc', 'https://www.figma.com/board/abc/Jam', 'https://evilfigma.com/files/team/1']) {
    assert.throws(() => parseAddress(address), /붙여넣으세요/);
  }
});

test('lists files of nested folders by project and marks registered ones', async () => {
  const answers = {
    '/v2/teams/1535/folders': { name: 'My Team', folders: [{ id: '2', name: 'Shop' }, { id: '1', name: 'Admin' }] },
    '/v2/folders/1/files': { files: [{ key: 'known', name: 'Console' }] },
    '/v2/folders/1/folders': { folders: [] },
    '/v2/folders/2/files': { files: [{ key: 'b', name: 'Web' }, { key: 'a', name: 'App' }] },
    '/v2/folders/2/folders': { folders: [{ id: '3', name: 'Winter' }] },
    '/v2/folders/3/files': { files: [{ key: 'c', name: 'Event' }] },
    '/v2/folders/3/folders': { folders: [] },
  };
  const list = await listFiles(TEAM, async (path) => answers[path] ?? assert.fail(path), registered);
  assert.equal(list.status, 'ready');
  assert.deepEqual(list.files.map(({ project, name, key, registered: known }) => [project, name, key, known]), [
    ['Admin', 'Console', 'known', true], ['Shop', 'App', 'a', false], ['Shop', 'Web', 'b', false], ['Winter', 'Event', 'c', false],
  ]);
});

test('reads one file by address and explains refusals', async () => {
  const meta = async () => ({ file: { name: 'Web', folder_name: 'Shop' } });
  assert.deepEqual(await listFiles('https://www.figma.com/design/abc/Web', meta, registered), { status: 'ready', files: [{ key: 'abc', name: 'Web', project: 'Shop', registered: false }] });
  const draft = await listFiles('https://www.figma.com/design/abc/Web', async () => ({ file: { name: 'Web' } }), registered);
  assert.match(draft.message, /프로젝트에 들어 있지 않습니다/);
  const refused = await listFiles(TEAM, async () => { throw new Error('Figma API returned HTTP 403'); }, registered);
  assert.equal(refused.status, 'failed');
  assert.match(refused.message, /folders:read/);
});

test('the server starts the workflow only for a valid file key', async () => {
  const channel = new EventEmitter();
  const calls = [];
  registerFigmaSync(channel, async (args) => { calls.push(args); throw new Error('stop'); }, async (address) => ({ status: 'ready', files: [], address }));
  const listed = new Promise((done) => channel.once(FILES, done));
  channel.emit(LIST, TEAM);
  assert.equal((await listed).address, TEAM);
  for (const key of [undefined, '', 'a b', '--repo=x', { key: 'abc' }]) channel.emit(ADD, key);
  assert.equal(calls.length, 0);
  const failed = new Promise((done) => channel.on(STATE, (state) => state.status === 'failed' && done(state)));
  channel.emit(ADD, 'abc123');
  await failed;
  assert.deepEqual(calls[0].slice(0, 3), ['workflow', 'run', 'figma-sync.yml']);
  assert.deepEqual(calls[0].slice(-2), ['-f', 'file_key=abc123']);
});

test('adding a file keeps the registered ones and refuses duplicates', () => {
  const config = { out: 'out', files: [{ fileKey: 'known', strict: ['Button/Primary'] }] };
  assert.deepEqual(addFile(config, 'new1').files, [{ fileKey: 'known', strict: ['Button/Primary'] }, { fileKey: 'new1' }]);
  assert.throws(() => addFile(config, 'known'), /already registered/);
  assert.throws(() => addFile(config, '$(id)'), /not a Figma file key/);
});
