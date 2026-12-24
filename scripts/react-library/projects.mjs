import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { LIBRARY, readLibrary, ROOT } from './files.mjs';
import { cleanOverrides, originalColors, tokenColors } from './overrides.mjs';
import { projectStories } from './story.mjs';

const FIGMA = 'examples/figma';
export const PROJECTS = `${LIBRARY}/projects`;

const folders = async (path) => (await readdir(path, { withFileTypes: true }).catch((error) => {
  if (error.code === 'ENOENT') return [];
  throw error;
})).filter((item) => item.isDirectory()).map(({ name }) => name).sort();

/** The name of a Figma project as it is in the sidebar. Its folder name may differ. */
async function projectName(root, directory) {
  const project = resolve(root, FIGMA, directory);
  for (const file of await folders(project)) for (const page of await folders(resolve(project, file))) {
    const manifest = await readFile(resolve(project, file, page, 'manifest.json'), 'utf8').catch(() => null);
    const name = manifest && JSON.parse(manifest)[0]?.project_name;
    if (name) return name;
  }
  return directory;
}

async function writeStories(root, directory) {
  const [{ components }, name] = await Promise.all([readLibrary(root), projectName(root, directory)]);
  const path = resolve(root, PROJECTS, directory, 'React.stories.tsx');
  await mkdir(dirname(path), { recursive: true });
  const text = projectStories(directory, name, components);
  // Writing the same text would reload the page that is being edited.
  if (await readFile(path, 'utf8').catch(() => null) !== text) await writeFile(path, text);
}

/** Show the current components in every Figma project. A new project starts with the original look. */
export async function updateProjects(root) {
  for (const directory of await folders(resolve(root, FIGMA))) await writeStories(root, directory);
}

/** Store what a project changes, and nothing else. */
export async function saveOverrides(project, overrides, { root = ROOT } = {}) {
  if (!(await folders(resolve(root, FIGMA))).includes(project)) throw new Error(`"${project}"은(는) 없는 프로젝트입니다.`);
  const colors = Object.keys(originalColors(await readFile(resolve(root, LIBRARY, 'theme.css'), 'utf8')));
  const tokens = tokenColors(JSON.parse(await readFile(resolve(root, 'design-data', project, 'tokens.json'), 'utf8').catch(() => '{}')));
  const text = `${JSON.stringify(cleanOverrides(overrides, colors, tokens), null, 2)}\n`;
  await writeStories(root, project);
  await writeFile(resolve(root, PROJECTS, project, 'overrides.json'), text);
}
