import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { linkedTokens } from './tokens.mjs';

/** Folder name of a Figma project. */
export function projectDirectory(name) {
  const value = name.normalize('NFKC').replace(/[/\\]/g, '-').replace(/[^\p{L}\p{N}._ -]/gu, '').trim();
  if (!value || value === '.' || value === '..') throw new Error('Figma project name cannot be used as a directory');
  return value;
}

/** Prefix that keeps the CSS classes and variables of one project apart from the others. */
export function projectPrefix(name) {
  const value = projectDirectory(name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  if (!value) throw new Error(`Figma project name "${name}" needs a letter or digit`);
  return value;
}

const tokenPath = (root, directory) => resolve(root, 'design-data', directory, 'tokens.json');
const readText = (path) => readFile(path, 'utf8').catch((error) => {
  if (error.code === 'ENOENT') return null;
  throw error;
});

/**
 * Find the token file of a project. It is keyed by project name, so after a rename in Figma it is still
 * under the old name: previousPath is then set, and the caller decides whether to move it.
 * fileKeys are the Figma files known to be in this project.
 */
export async function findTokens(root, projectName, fileKeys) {
  const directory = projectDirectory(projectName);
  const path = tokenPath(root, directory);
  const source = await readText(path);
  if (source !== null) return { path, source, previousPath: null };

  const folders = await readdir(resolve(root, 'design-data'), { withFileTypes: true }).catch(() => []);
  for (const folder of folders.filter((item) => item.isDirectory())) {
    const previousPath = tokenPath(root, folder.name);
    const previous = await readText(previousPath);
    if (previous === null) continue;
    const owners = new Set(linkedTokens(JSON.parse(previous)).map((token) => token.fileKey));
    if (!fileKeys.some((key) => owners.has(key))) continue;
    if ([...owners].some((key) => !fileKeys.includes(key))) {
      throw new Error(`design-data/${folder.name}/tokens.json has tokens of Figma files that are now in different projects. Move the tokens of ${fileKeys.join(', ')} to design-data/${directory}/tokens.json.`);
    }
    return { path, source: previous, previousPath };
  }
  // A new project has no named tokens yet, so its colors stay literal values.
  return { path, source: null, previousPath: null };
}
