import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '../..');
export const LIBRARY = 'examples/react';
const LIST = `${LIBRARY}/library.json`;

/** components: everything whose code is here. defaults: what a new project starts with. projects: which of them each project shows, by folder name. */
export async function readLibrary(root) {
  const library = JSON.parse(await readFile(resolve(root, LIST), 'utf8'));
  return { ...library, defaults: library.defaults ?? [], projects: library.projects ?? {} };
}
export const writeLibrary = (root, library) => writeFile(resolve(root, LIST), `${JSON.stringify(library, null, 2)}\n`);
