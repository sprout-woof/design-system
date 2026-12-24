import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { linkedToken, originalColors, tokenColors } from './colors.mjs';
import { LIBRARY, readLibrary, ROOT } from './files.mjs';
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
  await writeFile(path, projectStories(directory, name, components));
}

/** Show the current components in every Figma project. A new project starts with the original colors. */
export async function updateProjects(root) {
  for (const directory of await folders(resolve(root, FIGMA))) await writeStories(root, directory);
}

/** Store what a project changes, and nothing else. colors: { primary: '{color.primary}', border: '#rrggbb' } */
export async function saveColors(project, colors, { root = ROOT } = {}) {
  if (!(await folders(resolve(root, FIGMA))).includes(project)) throw new Error(`"${project}"은(는) 없는 프로젝트입니다.`);
  const original = originalColors(await readFile(resolve(root, LIBRARY, 'theme.css'), 'utf8'));
  const tokens = tokenColors(JSON.parse(await readFile(resolve(root, 'design-data', project, 'tokens.json'), 'utf8').catch(() => '{}')));
  for (const [name, value] of Object.entries(colors)) {
    if (!Object.hasOwn(original, name)) throw new Error(`"${name}"은(는) 없는 색 이름입니다.`);
    const token = typeof value === 'string' && linkedToken(value);
    if (token ? !Object.hasOwn(tokens, token) : !/^#[0-9a-f]{6}$/.test(value)) throw new Error(`${name}: "${value}"은(는) 쓸 수 없는 색입니다.`);
  }
  const path = resolve(root, PROJECTS, project, 'colors.json');
  await mkdir(dirname(path), { recursive: true });
  // In the order of theme.css, so a change shows up as one line.
  const sorted = Object.fromEntries(Object.keys(original).filter((name) => Object.hasOwn(colors, name)).map((name) => [name, colors[name]]));
  await writeFile(path, `${JSON.stringify(sorted, null, 2)}\n`);
  await writeStories(root, project);
}
