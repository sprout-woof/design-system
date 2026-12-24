import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '../..');
export const LIBRARY = 'examples/react';
const LIST = `${LIBRARY}/library.json`;

/** What was added so far: { source, components }. */
export const readLibrary = async (root) => JSON.parse(await readFile(resolve(root, LIST), 'utf8'));
export const writeLibrary = (root, library) => writeFile(resolve(root, LIST), `${JSON.stringify(library, null, 2)}\n`);
