import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { LIBRARY, readLibrary, ROOT } from './files.mjs';
import { cleanParts, cleanTheme, originalColors, tokenColors } from './overrides.mjs';
import { pascal, projectStory } from './story.mjs';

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
  for (const component of components) {
    const folder = resolve(root, PROJECTS, directory, pascal(component));
    const path = resolve(folder, `${pascal(component)}.stories.tsx`);
    const text = projectStory(directory, name, component);
    // Writing the same text would reload the page that is being edited.
    if (await readFile(path, 'utf8').catch(() => null) === text) continue;
    await mkdir(folder, { recursive: true });
    await writeFile(path, text);
  }
}

/** Show the current components in every Figma project. A new project starts with the original look. */
export async function updateProjects(root) {
  for (const directory of await folders(resolve(root, FIGMA))) await writeStories(root, directory);
}

/** Store what a project changes, and nothing else. A component that is not named stays as it is. */
export async function saveOverrides(project, { theme = {}, components = {} }, { root = ROOT } = {}) {
  if (!(await folders(resolve(root, FIGMA))).includes(project)) throw new Error(`"${project}"은(는) 없는 프로젝트입니다.`);
  const known = (await readLibrary(root)).components.map(pascal);
  for (const component of Object.keys(components)) if (!known.includes(component)) throw new Error(`"${component}"은(는) 없는 컴포넌트입니다.`);
  const colors = Object.keys(originalColors(await readFile(resolve(root, LIBRARY, 'theme.css'), 'utf8')));
  const tokens = tokenColors(JSON.parse(await readFile(resolve(root, 'design-data', project, 'tokens.json'), 'utf8').catch(() => '{}')));
  // Check everything before anything is written.
  const files = [['theme.json', cleanTheme(theme, colors, tokens)], ...Object.entries(components).map(([component, parts]) => [`${component}/overrides.json`, cleanParts(parts, tokens)])];
  await writeStories(root, project);
  for (const [file, changes] of files) {
    const path = resolve(root, PROJECTS, project, file);
    if (Object.keys(changes).length) await writeFile(path, `${JSON.stringify(changes, null, 2)}\n`);
    else await rm(path, { force: true });
  }
}
