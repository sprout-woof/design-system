#!/usr/bin/env node
/** Make the Storybook project React: components that are not drawn in Figma yet, converted from sample nodes. */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as samples from '../test/fixtures/behaviors.mjs';
import { syncFigma } from './figma-sync.mjs';

const root = resolve(import.meta.dirname, '../generated');
await rm(resolve(root, 'examples'), { recursive: true, force: true });
await mkdir(root, { recursive: true });
const children = [samples.pageOf([samples.snackbar(), samples.banner(), samples.dialog(), samples.tooltip(), samples.calendar()], '0:1', 'Components')];
const [{ failures }] = await syncFigma({
  root, out: 'examples',
  sources: [{ fileKey: 'react', metadata: { name: 'React', folder_name: 'React' }, payload: { document: { id: '0:0', name: 'Document', type: 'DOCUMENT', children } } }],
});
if (failures.length) throw new Error(failures.map(({ message }) => message).join('\n'));

// There is no Figma file to link to.
const directory = resolve(root, 'examples/React/react/Components');
for (const file of (await readdir(directory)).filter((name) => name.endsWith('.stories.tsx'))) {
  const path = resolve(directory, file);
  const source = await readFile(path, 'utf8');
  await writeFile(path, source.replace(/"Figma source: [^"]*"/, '"Figma에 아직 없는 기본 컴포넌트입니다. 모양은 예시이며, 같은 이름으로 Figma에 그리면 그 모양으로 만들어집니다."'));
}
