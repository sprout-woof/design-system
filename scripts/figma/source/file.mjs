import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fetchFigmaNode } from './api.mjs';

// Git ignores this folder. The repository is public, so a whole Figma file must not be committed.
const LOCAL = process.env.CI ? null : resolve(import.meta.dirname, '../../../generated/figma-files');

/**
 * Read a whole Figma file with its metadata: { payload, metadata }.
 * Figma limits how often a file is read, but hardly its metadata. So a file that did not change since the last read comes from directory.
 * Without a directory, as in GitHub Actions, it is always read from Figma.
 */
export async function readFigmaFile(fileKey, token, { directory = LOCAL, read = fetchFigmaNode } = {}) {
  const url = `https://api.figma.com/v1/files/${fileKey}`;
  // Before the file: an edit between the two reads then only causes another read next time.
  const { file: metadata } = await read(`${url}/meta`, token);
  const { version, last_touched_at: touched } = metadata;
  const path = directory && version && touched ? resolve(directory, `${fileKey}.json`) : null;
  const stored = path && await readFile(path, 'utf8').then(JSON.parse).catch(() => null);
  if (stored?.payload && stored.version === version && stored.touched === touched) {
    console.log(`${metadata.name}: not changed in Figma, using the copy in ${path}`);
    return { payload: stored.payload, metadata };
  }
  const payload = await read(url, token);
  if (path) {
    await mkdir(dirname(path), { recursive: true });
    const temporary = `${path}.${process.pid}`;
    await writeFile(temporary, JSON.stringify({ version, touched, payload }));
    await rename(temporary, path);
  }
  return { payload, metadata };
}
