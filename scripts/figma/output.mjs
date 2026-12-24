import { access, mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, posix, resolve } from 'node:path';
import { reactName } from '../component-names.mjs';
import { canReuseComponent } from './reuse.mjs';
import { pageForNode, storyOutputs, storySource } from './source.mjs';

const FULL_FILE = 'convert the full Figma file';

/** Figma names a duplicated page "Sample 2", so drop spaces: Sample2. */
export function pageDirectory(page) {
  const directory = page.name.replace(/\s+/g, '');
  if (!/^[A-Z][A-Za-z0-9]*$/.test(directory)) {
    throw new Error(`Invalid Figma page name "${page.name}" (${page.id}). Rename the page in Figma to start with a capital letter and use only letters, digits, and spaces, such as Actions.`);
  }
  return directory;
}

/** Prefix generated classes with the page so equal component names on two pages can share a screen. */
export function scopeToPage({ name, tsx, css }, directory) {
  const page = directory.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  return {
    name,
    tsx: tsx.replaceAll('className="figma-', `className="figma-${page}__`),
    css: css.replaceAll('.figma-', `.figma-${page}__`).replace("@import './tokens.css'", "@import '../tokens.css'"),
  };
}

function assertUniquePages(pages) {
  const seen = new Map();
  for (const { id, directory } of pages) {
    const key = directory.toLowerCase();
    const other = seen.get(key);
    if (other && other !== id) throw new Error(`Figma page name "${directory}" is used by pages ${other} and ${id}. Rename one of them in Figma.`);
    seen.set(key, id);
  }
}

const componentFile = ({ directory, entry }) => posix.join(directory, entry.output);
const storyFile = ({ directory, entry }) => `${directory}/${reactName(entry.name)}.stories.tsx`;
const ownsComponent = ({ entry }) => !entry.reused_component_id;

function generatedFiles(records) {
  const files = new Set();
  for (const record of records) {
    files.add(storyFile(record));
    files.add(`${record.directory}/manifest.json`);
    if (!ownsComponent(record)) continue;
    if (!/^[A-Za-z0-9]+\.tsx$/.test(record.entry.output)) throw new Error(`Unexpected output "${record.entry.output}" in ${record.directory}/manifest.json`);
    files.add(componentFile(record));
    files.add(componentFile(record).replace(/\.tsx$/, '.css'));
  }
  return files;
}

/**
 * Combine this conversion with earlier page manifests. Records are { directory, entry }.
 * completePages is 'all' for a full file, or the IDs of pages converted in full.
 */
export function planOutput(previous, incoming, completePages) {
  const selected = new Set(incoming.map(({ entry }) => entry.original_id));
  const retained = completePages === 'all' ? [] : previous.filter(({ entry }) =>
    !selected.has(entry.original_id) && !completePages.has(entry.page_id));
  const directories = new Map(incoming.map(({ directory, entry }) => [entry.page_id, directory]));
  for (const { directory, entry } of retained) {
    const current = directories.get(entry.page_id);
    if (current && current !== directory) {
      throw new Error(`Figma page ${entry.page_id} was renamed from "${directory}" to "${current}"; convert the full page or file`);
    }
  }
  const records = [...retained, ...incoming];
  assertUniquePages(records.map(({ directory, entry }) => ({ id: entry.page_id, directory })));

  const incomingStories = new Set(incoming.map(storyFile));
  if (retained.some((record) => incomingStories.has(storyFile(record)))) {
    throw new Error('Partial conversion would overwrite another preview in the same story; convert the full Figma page or file');
  }
  const owned = new Set(records.filter(ownsComponent).map(componentFile));
  const dangling = retained.find((record) => !owned.has(componentFile(record)));
  if (dangling) {
    throw new Error(`${dangling.directory}/${dangling.entry.name} (${dangling.entry.original_id}) still imports ${componentFile(dangling)}, which this conversion moves or removes; ${FULL_FILE}`);
  }
  const files = generatedFiles(records);
  return { records, obsolete: [...generatedFiles(previous)].filter((file) => !files.has(file)) };
}

async function readManifests(root) {
  const directories = await readdir(root, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  if (directories.some((item) => item.name === 'manifest.json')) {
    throw new Error(`${root} uses the old layout without page directories; remove it and ${FULL_FILE}`);
  }
  const manifests = await Promise.all(directories.filter((item) => item.isDirectory()).map(async ({ name }) => {
    const source = await readFile(resolve(root, name, 'manifest.json'), 'utf8').catch((error) => {
      if (error.code === 'ENOENT') return '[]';
      throw error;
    });
    return JSON.parse(source).map((entry) => ({ directory: name, entry }));
  }));
  return manifests.flat();
}

const removeIfEmpty = (directory) => rmdir(directory).catch((error) => {
  if (!['ENOTEMPTY', 'EEXIST', 'ENOENT'].includes(error.code)) throw error;
});
const exists = (path) => access(path).then(() => true, () => false);

/** Find where this file was written before; its Figma project may have been renamed since. */
async function previousRoot(out, projectDirectory, fileKey) {
  const root = resolve(out, projectDirectory, fileKey);
  if (await exists(root)) return root;
  const projects = await readdir(out, { withFileTypes: true }).catch(() => []);
  for (const { name } of projects) {
    if (await exists(resolve(out, name, fileKey))) return resolve(out, name, fileKey);
  }
  return root;
}

/** Storybook groups by project and page, so two files in one project cannot use the same page name. */
async function assertPagesFreeInProject(project, fileKey, directories) {
  const files = await readdir(project, { withFileTypes: true }).catch(() => []);
  for (const { name } of files) {
    if (name === fileKey) continue;
    for (const directory of directories) {
      if (await exists(resolve(project, name, directory, 'manifest.json'))) {
        throw new Error(`Figma page name "${directory}" is also used by file ${name} in the same project. Rename one of them in Figma.`);
      }
    }
  }
}

/** Mark instances that render the same as their source component. */
export function markReused(results, variables, fileKey) {
  const components = new Map(results.filter(({ node }) => node.type === 'COMPONENT').map((result) => [result.node.id, result]));
  for (const result of results) {
    const component = components.get(result.node.componentId);
    if (component && canReuseComponent(result.node, component.node, variables, fileKey)) {
      result.reuseName = component.name;
      result.reuseDirectory = component.directory;
    }
  }
}

export function assertUniqueNames(results) {
  const names = results.map(({ directory = '', name }) => `${directory}/${name}`);
  if (new Set(names).size !== names.length) {
    throw new Error('Multiple components on the same page have the same generated name; use --name to select one');
  }
}

export function manifestEntry({ node, name, reuseName, directory, reuseDirectory }, fileKey, source = {}) {
  const output = `${reuseName ?? name}.tsx`;
  return {
    original_id: node.id,
    ...(node.type === 'INSTANCE' ? {
      component_original_id: node.componentId,
      overridden_fields: [...new Set((node.overrides ?? []).flatMap((override) => override.overriddenFields ?? []))],
      ...(reuseName ? { reused_component_id: node.componentId } : {}),
    } : {}),
    ...source,
    ...(fileKey ? { source_url: `https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}` } : {}),
    type: node.type,
    name: node.name,
    output: reuseName && reuseDirectory !== directory ? `../${reuseDirectory}/${output}` : output,
  };
}

/** Write <out>/<project>/<file key>/<Page>/ for every page in results and remove files that earlier conversions no longer need. */
export async function writePages({ out, projectDirectory, payload, results, variables, tokensCss, fileKey, fileName, projectName, completePages }) {
  for (const result of results) {
    result.page = pageForNode(payload, result.node.id);
    result.directory = pageDirectory(result.page);
  }
  assertUniquePages(results.map(({ page, directory }) => ({ id: page.id, directory })));
  assertUniqueNames(results);
  markReused(results, variables, fileKey);

  const groups = new Map();
  for (const result of results) {
    const key = `${result.page.id}/${result.node.name}`;
    if (!groups.has(key)) groups.set(key, { page: result.page, directory: result.directory, entries: [] });
    groups.get(key).entries.push(result);
  }
  const stories = storyOutputs([...groups.values()]);
  const incoming = results.map((result) => ({
    directory: result.directory,
    entry: manifestEntry(result, fileKey, {
      project_name: projectName, file_key: fileKey, file_name: fileName, page_id: result.page.id, page_name: result.page.name,
    }),
  }));
  const root = resolve(out, projectDirectory, fileKey);
  const oldRoot = await previousRoot(out, projectDirectory, fileKey);
  if (oldRoot !== root && completePages !== 'all') {
    throw new Error(`The Figma project of this file was renamed to "${projectName}"; ${FULL_FILE}`);
  }
  const { records, obsolete } = planOutput(await readManifests(oldRoot), incoming, completePages);
  const directories = new Set(records.map((record) => record.directory));
  await assertPagesFreeInProject(resolve(out, projectDirectory), fileKey, directories);

  const files = new Map([['tokens.css', tokensCss]]);
  for (const result of results.filter(({ reuseName }) => !reuseName)) {
    const { name, tsx, css } = scopeToPage(result, result.directory);
    files.set(`${result.directory}/${name}.tsx`, tsx);
    files.set(`${result.directory}/${name}.css`, css);
  }
  for (const { page, entries, file } of stories) {
    files.set(file, storySource({ entries, page, projectName, fileKey }));
  }
  for (const directory of directories) {
    const manifest = records.filter((record) => record.directory === directory).map(({ entry }) => entry);
    files.set(`${directory}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
  }

  if (oldRoot !== root) {
    await mkdir(dirname(root), { recursive: true });
    await rename(oldRoot, root);
    await removeIfEmpty(dirname(oldRoot));
  }
  await Promise.all(obsolete.map((file) => rm(resolve(root, file), { force: true })));
  await Promise.all([...new Set(obsolete.map((file) => dirname(file)))].map((directory) =>
    removeIfEmpty(resolve(root, directory))));
  await Promise.all([...new Set([...files.keys()].map((file) => dirname(file)))].map((directory) =>
    mkdir(resolve(root, directory), { recursive: true })));
  await Promise.all([...files].map(([file, content]) => writeFile(resolve(root, file), content)));
}
