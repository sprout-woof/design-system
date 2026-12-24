#!/usr/bin/env node
/** Convert the sample nodes of every named behavior, so local Storybook and its tests show them without a Figma file. */
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as samples from '../test/fixtures/behaviors.mjs';
import { syncFigma } from './figma-sync.mjs';

const root = resolve(import.meta.dirname, '../generated');
await rm(resolve(root, 'examples'), { recursive: true, force: true });
await mkdir(root, { recursive: true });
const children = [samples.pageOf([samples.snackbar(), samples.banner(), samples.dialog(), samples.tooltip(), samples.calendar()], '0:1', 'Behaviors')];
const [{ failures }] = await syncFigma({
  root, out: 'examples',
  sources: [{ fileKey: 'example', metadata: { name: 'Example', folder_name: 'Example' }, payload: { document: { id: '0:0', name: 'Document', type: 'DOCUMENT', children } } }],
});
if (failures.length) throw new Error(failures.map(({ message }) => message).join('\n'));
