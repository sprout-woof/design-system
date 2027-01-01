#!/usr/bin/env node
/** Convert the sample nodes of every named behavior, so the Storybook tests check them without a Figma file. */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as samples from '../../test/fixtures/behaviors.mjs';
import { syncFigma } from './sync.mjs';

const root = resolve(import.meta.dirname, '../../generated');
await rm(resolve(root, 'examples'), { recursive: true, force: true });
await mkdir(root, { recursive: true });
const children = [samples.pageOf([samples.snackbar(), samples.banner(), samples.dialog(), samples.tooltip(), samples.calendar(), ...samples.composed(), ...samples.buttonStates()], '0:1', 'Components')];
const [{ failures }] = await syncFigma({
  root, out: 'examples',
  sources: [{ fileKey: 'example', metadata: { name: 'Example', folder_name: 'Example' }, payload: { document: { id: '0:0', name: 'Document', type: 'DOCUMENT', children } } }],
});
if (failures.length) throw new Error(failures.map(({ message }) => message).join('\n'));

// They have no Figma file, so they are not shown.
const directory = resolve(root, 'examples/Example/example/Components');
for (const file of (await readdir(directory)).filter((name) => name.endsWith('.stories.tsx'))) {
  const path = resolve(directory, file);
  const source = await readFile(path, 'utf8');
  await writeFile(path, source.replace('const meta = {', "const meta = {\n  tags: ['!dev', '!autodocs'],"));
}
