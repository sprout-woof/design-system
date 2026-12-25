import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { mergePatch } from './changes.mjs';
import { LIBRARY, readLibrary, ROOT, writeLibrary } from './files.mjs';
import { cleanName, cleanParts, cleanTheme, originalColors, tokenColors } from './overrides.mjs';
import { pascal, projectStory } from './story.mjs';

const FIGMA = 'examples/figma';
export const PROJECTS = `${LIBRARY}/projects`;

const folders = async (path) => (await readdir(path, { withFileTypes: true }).catch((error) => {
  if (error.code === 'ENOENT') return [];
  throw error;
})).filter((item) => item.isDirectory()).map(({ name }) => name).sort();

/** Every project, by folder name. One with only tokens has no Figma components yet. */
export async function projectFolders(root) {
  const found = await Promise.all(['design-data', FIGMA].map((path) => folders(resolve(root, path))));
  return [...new Set(found.flat().map((name) => name.normalize('NFC')))].sort();
}

/** The name of a Figma project as it is in the sidebar. Its folder name may differ. */
export async function projectName(root, directory) {
  const project = resolve(root, FIGMA, directory);
  for (const file of await folders(project)) for (const page of await folders(resolve(project, file))) {
    const manifest = await readFile(resolve(project, file, page, 'manifest.json'), 'utf8').catch(() => null);
    const name = manifest && JSON.parse(manifest)[0]?.project_name;
    if (name) return name;
  }
  return directory;
}

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const instancePath = (root, project, component, id) => resolve(root, PROJECTS, project, component, 'instances', `${id}.json`);

/** The instances of a component, oldest first: { id: 'instance-1', name, parts }. */
async function readInstances(root, project, component) {
  const files = await readdir(resolve(root, PROJECTS, project, component, 'instances')).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const number = (id) => Number(id.slice('instance-'.length));
  const ids = files.map((file) => file.match(/^(instance-\d+)\.json$/)?.[1]).filter(Boolean).sort((a, b) => number(a) - number(b));
  return Promise.all(ids.map(async (id) => ({ id, ...JSON.parse(await readFile(instancePath(root, project, component, id), 'utf8')) })));
}

async function writeStories(root, directory) {
  const [{ projects }, name] = await Promise.all([readLibrary(root), projectName(root, directory)]);
  for (const component of projects[directory] ?? []) {
    const folder = resolve(root, PROJECTS, directory, pascal(component));
    const path = resolve(folder, `${pascal(component)}.stories.tsx`);
    const text = projectStory(directory, name, component, await readInstances(root, directory, pascal(component)));
    // Writing the same text would reload the page that is being edited.
    if (await readFile(path, 'utf8').catch(() => null) === text) continue;
    await mkdir(folder, { recursive: true });
    await writeFile(path, text);
  }
}

const projectComponents = async (root, project) => ((await readLibrary(root)).projects[project] ?? []).map(pascal);

async function checkPlace(root, project, components) {
  if (!(await projectFolders(root)).includes(project)) throw new Error(`"${project}"은(는) 없는 프로젝트입니다.`);
  const known = await projectComponents(root, project);
  for (const component of components) if (!known.includes(component)) throw new Error(`"${component}"은(는) 없는 컴포넌트입니다.`);
}

/** Write the stories of every project. A new project starts with the default components in their original look. */
export async function updateProjects(root) {
  const directories = await projectFolders(root);
  const library = await readLibrary(root);
  const added = directories.filter((directory) => !Object.hasOwn(library.projects, directory));
  if (added.length) {
    const projects = { ...library.projects, ...Object.fromEntries(added.map((directory) => [directory, library.defaults])) };
    await writeLibrary(root, { ...library, projects: Object.fromEntries(Object.entries(projects).sort(([a], [b]) => a < b ? -1 : 1)) });
  }
  for (const directory of directories) await writeStories(root, directory);
}

/** Store what a project changes, and nothing else. A component or instance that is not named stays as it is. */
export async function saveOverrides(project, { theme = {}, components = {} }, { root = ROOT } = {}) {
  await checkPlace(root, project, Object.keys(components).map((key) => key.split('/')[0]));
  const colors = Object.keys(originalColors(await readFile(resolve(root, LIBRARY, 'theme.css'), 'utf8')));
  const tokens = tokenColors(JSON.parse(await readFile(resolve(root, 'design-data', project, 'tokens.json'), 'utf8').catch(() => '{}')));
  // Check everything before anything is written.
  const files = [[resolve(root, PROJECTS, project, 'theme.json'), cleanTheme(theme, colors, tokens)]];
  for (const [key, changes] of Object.entries(components)) {
    const [component, id] = key.split('/');
    const parts = cleanParts(changes, tokens);
    if (!id) { files.push([resolve(root, PROJECTS, project, component, 'overrides.json'), parts]); continue; }
    const instance = await findInstance(root, project, component, id);
    files.push([instancePath(root, project, component, id), { name: instance.name, parts }]);
  }
  await writeStories(root, project);
  for (const [path, changes] of files) {
    if (Object.keys(changes).length) await writeFile(path, json(changes));
    else await rm(path, { force: true });
  }
}

async function findInstance(root, project, component, id) {
  const instance = (await readInstances(root, project, component)).find((item) => item.id === id);
  if (!instance) throw new Error(`${component}에 "${id}" 인스턴스가 없습니다.`);
  return instance;
}

/** Add an instance that looks like its component. Returns its id. */
export async function addInstance(project, component, name, { root = ROOT } = {}) {
  await checkPlace(root, project, [component]);
  const others = await readInstances(root, project, component);
  const id = `instance-${Math.max(0, ...others.map((other) => Number(other.id.slice('instance-'.length)))) + 1}`;
  const path = instancePath(root, project, component, id);
  const text = json({ name: cleanName(name, others.map((other) => other.name)), parts: {} });
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, { flag: 'wx' });
  await writeStories(root, project);
  return id;
}

export async function renameInstance(project, component, id, name, { root = ROOT } = {}) {
  await checkPlace(root, project, [component]);
  const { parts } = await findInstance(root, project, component, id);
  const others = (await readInstances(root, project, component)).filter((other) => other.id !== id);
  await writeFile(instancePath(root, project, component, id), json({ name: cleanName(name, others.map((other) => other.name)), parts }));
  await writeStories(root, project);
}

export async function removeInstance(project, component, id, { root = ROOT } = {}) {
  await checkPlace(root, project, [component]);
  await findInstance(root, project, component, id);
  await rm(instancePath(root, project, component, id));
  await writeStories(root, project);
}

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8').catch(() => '{}'));

/** Apply a patch from changes.mjs to what the project changes now. New instances get their final id here. */
export async function applyChanges(project, patch, { root = ROOT } = {}) {
  await checkPlace(root, project, []);
  const current = { theme: await readJson(resolve(root, PROJECTS, project, 'theme.json')), components: {} };
  for (const component of await projectComponents(root, project)) {
    current.components[component] = await readJson(resolve(root, PROJECTS, project, component, 'overrides.json'));
    for (const { id, parts } of await readInstances(root, project, component)) current.components[`${component}/${id}`] = parts;
  }
  const ids = new Map();
  // Removed and renamed first, so their old names are free.
  for (const [key, name] of Object.entries(patch.instances ?? {}).sort(([, a], [, b]) => (a === null ? 0 : 1) - (b === null ? 0 : 1))) {
    const [component, id = ''] = key.split('/');
    if (id.startsWith('new-')) continue;
    if (name === null) { await removeInstance(project, component, id, { root }); ids.set(key, null); }
    else await renameInstance(project, component, id, name, { root });
  }
  for (const [key, name] of Object.entries(patch.instances ?? {})) {
    const [component, id = ''] = key.split('/');
    if (id.startsWith('new-') && name !== null) ids.set(key, `${component}/${await addInstance(project, component, name, { root })}`);
  }
  const { theme, components } = mergePatch(current, { theme: patch.theme ?? {}, components: patch.components ?? {} });
  const named = Object.entries(components).map(([key, parts]) => [ids.has(key) ? ids.get(key) : key, parts]).filter(([key]) => key);
  // A component whose changes were all taken back is written as empty, which removes its file.
  for (const key of Object.keys(current.components)) if (!key.includes('/') && !Object.hasOwn(components, key)) named.push([key, {}]);
  await saveOverrides(project, { theme, components: Object.fromEntries(named) }, { root });
}
