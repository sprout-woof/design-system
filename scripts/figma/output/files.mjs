import { access, mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { reactName } from '../source/names.mjs';
import { projectDirectory, projectPrefix } from '../source/projects.mjs';
import { ownsFiles, resolveInstances } from '../render/reuse.mjs';
import { componentEvents, pageForNode, storyOutputs, storySource } from './stories.mjs';

const FULL_FILE = 'convert the full Figma file';

/** Figma names a duplicated page "Sample 2", so drop spaces: Sample2. */
export function pageDirectory(page) {
  const directory = page.name.replace(/\s+/g, '');
  if (!/^[A-Z][A-Za-z0-9]*$/.test(directory)) {
    throw new Error(`Invalid Figma page name "${page.name}" (${page.id}). Rename the page in Figma to start with a capital letter and use only letters, digits, and spaces, such as Actions.`);
  }
  return directory;
}

/** Prefix generated classes with the project and page so equal component names can share a screen. */
export function scopeToPage({ name, tsx, css }, project, directory) {
  const page = directory.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  return {
    name,
    tsx: tsx.replace(/className=(\{?)"figma-/g, `className=$1"figma-${project}__${page}__`),
    css: css.replaceAll('.figma-', `.figma-${project}__${page}__`).replace("@import './tokens.css'", "@import '../../tokens.css'"),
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

const isComponent = ({ entry }) => entry.type === 'COMPONENT';
const storyFile = ({ directory, entry }) => `${directory}/${reactName(entry.name)}.stories.tsx`;

function generatedFiles(records) {
  const files = new Set();
  for (const record of records) {
    files.add(storyFile(record));
    files.add(`${record.directory}/manifest.json`);
    if (isComponent(record)) files.add(`${record.directory}/index.ts`);
    if (!/^[A-Za-z0-9]+\.tsx$/.test(record.entry.output)) throw new Error(`Unexpected output "${record.entry.output}" in ${record.directory}/manifest.json`);
    files.add(`${record.directory}/${record.entry.output}`);
    files.add(`${record.directory}/${record.entry.output.replace(/\.tsx$/, '.css')}`);
  }
  return files;
}

/**
 * Combine this conversion with earlier page manifests. Records are { directory, entry }.
 * completePages is 'all' for a full file, or the IDs of pages converted in full.
 * skipped holds the IDs of converted instances that need no output.
 * An earlier output that stays may import a component, so the file of that component must stay too.
 * failed holds the IDs of components that could not be converted; they keep their earlier output.
 */
export function planOutput(previous, incoming, completePages, skipped = [], failed = new Set()) {
  const selected = new Set([...incoming.map(({ entry }) => entry.original_id), ...skipped]);
  const retained = previous.filter(({ entry }) => failed.has(entry.component_original_id ?? entry.original_id)
    || (completePages !== 'all' && !selected.has(entry.original_id) && !completePages.has(entry.page_id)));
  const directories = new Map(incoming.map(({ directory, entry }) => [entry.page_id, directory]));
  for (const { directory, entry } of retained) {
    const current = directories.get(entry.page_id);
    if (current && current !== directory) {
      throw new Error(`Figma page ${entry.page_id} was renamed from "${directory}" to "${current}"; ${failed.size ? `fix ${entry.name} (${entry.original_id}) first, because its earlier output cannot be renamed` : 'convert the full page or file'}`);
    }
  }
  const records = [...retained, ...incoming];
  assertUniquePages(records.map(({ directory, entry }) => ({ id: entry.page_id, directory })));

  const files = generatedFiles(records);
  for (const { directory, entry } of retained) {
    for (const id of entry.uses ?? []) {
      const used = previous.find((record) => isComponent(record) && record.entry.original_id === id);
      if (!used || files.has(`${used.directory}/${used.entry.output}`)) continue;
      throw new Error(`${entry.name} (${entry.original_id}) in ${directory} uses ${used.entry.name} (${id}), which was renamed, moved, or removed; ${failed.has(entry.component_original_id ?? entry.original_id) ? `fix ${entry.name} first, because its earlier output cannot be updated` : FULL_FILE}`);
    }
  }
  const kept = new Set(retained);
  const changedStories = new Set([...incoming, ...previous.filter((record) => !kept.has(record))].map(storyFile));
  if (retained.some((record) => changedStories.has(storyFile(record)))) {
    throw new Error('Partial conversion would overwrite another preview in the same story; convert the full Figma page or file');
  }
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
async function previousRoot(out, project, fileKey) {
  const root = resolve(out, project, fileKey);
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

export function assertUniqueNames(results) {
  const names = results.map(({ directory = '', name }) => `${directory}/${name}`);
  if (new Set(names).size !== names.length) {
    throw new Error('Multiple components on the same page have the same generated name; use --name to select one');
  }
}

export const overriddenFields = (node) => [...new Set((node.overrides ?? []).flatMap((override) => override.overriddenFields ?? []))];

/** What an app that already uses the components must react to: removed or renamed components and props. */
export function breakingChanges(previous, records) {
  const current = new Map(records.filter(isComponent).map((record) => [record.entry.original_id, record]));
  return previous.filter(isComponent).flatMap(({ directory, entry }) => {
    const next = current.get(entry.original_id);
    const component = `${entry.name} (${entry.original_id})`;
    if (!next) return [{ component, message: '컴포넌트가 삭제됩니다' }];
    const changes = [];
    const path = (page, output) => `${page}/${output.replace(/\.tsx$/, '')}`;
    if (path(directory, entry.output) !== path(next.directory, next.entry.output)) {
      changes.push(`import 이름이 ${path(directory, entry.output)}에서 ${path(next.directory, next.entry.output)}(으)로 바뀝니다`);
    }
    const lost = Object.keys(entry.props ?? {}).filter((prop) => !(prop in (next.entry.props ?? {})));
    if (lost.length) changes.push(`받던 값이 없어집니다: ${lost.join(', ')}`);
    const silent = (entry.events ?? []).filter((event) => !(next.entry.events ?? []).includes(event));
    if (silent.length) changes.push(`이벤트가 없어집니다: ${silent.join(', ')}`);
    return changes.map((message) => ({ component, message }));
  });
}

/** Keep one component per generated name: the one already exported, otherwise the first. */
function rejectDuplicateNames(results, previous) {
  const exported = new Set(previous.map(({ entry }) => entry.original_id));
  const owners = new Map();
  for (const result of [...results].sort((a, b) => exported.has(b.node.id) - exported.has(a.node.id))) {
    const key = `${result.directory}/${result.name}`;
    if (!owners.has(key)) owners.set(key, result);
  }
  return results.filter((result) => {
    const owner = owners.get(`${result.directory}/${result.name}`);
    if (owner === result) return false;
    result.duplicateName = `The name is already used by ${owner.node.name} (${owner.node.id}) on the same page. Rename one of them in Figma.`;
    return true;
  });
}

export function manifestEntry({ node, name, props = {}, instances = [], uses = [], events = [] }, fileKey, source = {}) {
  return {
    original_id: node.id,
    ...(node.type === 'INSTANCE' ? { component_original_id: node.componentId, overridden_fields: overriddenFields(node) } : {}),
    ...source,
    ...(fileKey ? { source_url: `https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}` } : {}),
    type: node.type,
    name: node.name,
    output: `${name}.tsx`,
    ...(Object.keys(props).length ? { props } : {}),
    ...(componentEvents(node, events).length ? { events: componentEvents(node, events) } : {}),
    ...(uses.length ? { uses } : {}),
    ...(instances.length ? { instances: instances.map((instance) => ({ original_id: instance.node.id, overridden_fields: overriddenFields(instance.node), props: instance.props })) } : {}),
  };
}

/** The project's tokens.css goes with its last file. */
async function removeProjectIfEmpty(project) {
  const left = await readdir(project);
  if (left.length === 1 && left[0] === 'tokens.css') await rm(resolve(project, 'tokens.css'));
  await removeIfEmpty(project);
}

/**
 * Write <out>/<project>/<file key>/<Page>/ for every page in results and remove files that earlier conversions no longer need.
 * All files of a project share <out>/<project>/tokens.css.
 * With failures, a list of { node, message } for components that cannot be converted, problems of one component
 * are added there and its earlier output stays. Without it they throw. Returns the changes that affect apps.
 */
export async function writePages({ failures = null, out, payload, results, variables, tokensCss, fileKey, fileName, projectName, completePages, library = null }) {
  const project = projectDirectory(projectName);
  const root = resolve(out, project, fileKey);
  const oldRoot = await previousRoot(out, project, fileKey);
  const previous = await readManifests(oldRoot);
  const failed = new Set((failures ?? []).map(({ node }) => node.id));
  const fail = (result, message) => {
    if (!failures) throw new Error(message);
    failures.push({ node: result.node, message });
    failed.add(result.node.id);
  };
  // An instance of a component that failed has nothing to be compared with, so it keeps its earlier output too.
  const usable = () => results.filter(({ node }) => !failed.has(node.id) && !failed.has(node.componentId));
  resolveInstances(usable(), payload, variables, fileKey, library);
  for (const result of usable().filter(ownsFiles)) {
    result.page = pageForNode(payload, result.node.id);
    try {
      result.directory = pageDirectory(result.page);
    } catch (error) {
      fail(result, error.message);
    }
  }
  if (failures) for (const result of rejectDuplicateNames(usable().filter(ownsFiles), previous)) fail(result, result.duplicateName);
  const generated = usable().filter(ownsFiles);
  assertUniquePages(generated.map(({ page, directory }) => ({ id: page.id, directory })));
  assertUniqueNames(generated);

  const groups = new Map();
  for (const result of generated) {
    const key = `${result.page.id}/${result.node.name}`;
    if (!groups.has(key)) groups.set(key, { page: result.page, directory: result.directory, entries: [] });
    groups.get(key).entries.push(result);
  }
  const stories = storyOutputs([...groups.values()]);
  const incoming = generated.map((result) => ({
    directory: result.directory,
    entry: manifestEntry(result, fileKey, {
      project_name: projectName, file_key: fileKey, file_name: fileName, page_id: result.page.id, page_name: result.page.name,
    }),
  }));
  if (oldRoot !== root && completePages !== 'all') {
    throw new Error(`The Figma project of this file was renamed to "${projectName}"; ${FULL_FILE}`);
  }
  const { records, obsolete } = planOutput(previous, incoming, completePages,
    results.filter((result) => !ownsFiles(result)).map(({ node }) => node.id), failed);
  const kept = records.find(({ entry }) => failed.has(entry.component_original_id ?? entry.original_id));
  if (oldRoot !== root && kept) throw new Error(`The Figma project was renamed to "${projectName}"; fix ${kept.entry.name} (${kept.entry.original_id}) first, because its earlier output cannot be renamed`);
  const directories = new Set(records.map((record) => record.directory));
  await assertPagesFreeInProject(resolve(out, project), fileKey, directories);

  if (!records.length) {
    // Nothing to show yet, or everything was removed in Figma. The project may still have other files.
    if (previous.length) {
      await Promise.all(obsolete.map((file) => rm(resolve(oldRoot, file), { force: true })));
      await Promise.all([...new Set(obsolete.map((file) => dirname(file)))].map((directory) => removeIfEmpty(resolve(oldRoot, directory))));
      await removeIfEmpty(oldRoot);
      await removeProjectIfEmpty(dirname(oldRoot));
    }
    if (await exists(resolve(out, project))) await writeFile(resolve(out, project, 'tokens.css'), tokensCss);
    return breakingChanges(previous, records);
  }

  const files = new Map([['../tokens.css', tokensCss]]);
  for (const result of generated) {
    const { name, tsx, css } = scopeToPage(result, projectPrefix(projectName), result.directory);
    files.set(`${result.directory}/${name}.tsx`, tsx);
    files.set(`${result.directory}/${name}.css`, css);
  }
  for (const { page, entries, file } of stories) {
    files.set(file, storySource({
      entries, page, projectName, fileKey, importPath: `@sprout-woof/design-system/${project}/${entries[0].directory}`,
      find: (id) => library?.has(id) ? { node: library.node(id), page: pageForNode(payload, id) } : null,
    }));
  }
  for (const directory of directories) {
    const manifest = records.filter((record) => record.directory === directory).map(({ entry }) => entry);
    files.set(`${directory}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
    // The package exports this file. Instances stay out, because their names contain node IDs.
    const names = records.filter((record) => record.directory === directory && isComponent(record)).map(({ entry }) => entry.output.replace(/\.tsx$/, ''));
    if (names.length) files.set(`${directory}/index.ts`, names.map((name) => `export { ${name}, type ${name}Props } from './${name}.js';\n`).join(''));
  }

  if (oldRoot !== root) {
    await mkdir(dirname(root), { recursive: true });
    await rename(oldRoot, root);
    await removeProjectIfEmpty(dirname(oldRoot));
  }
  await Promise.all(obsolete.map((file) => rm(resolve(root, file), { force: true })));
  await Promise.all([...new Set(obsolete.map((file) => dirname(file)))].map((directory) =>
    removeIfEmpty(resolve(root, directory))));
  await Promise.all([...new Set([...files.keys()].map((file) => dirname(file)))].map((directory) =>
    mkdir(resolve(root, directory), { recursive: true })));
  await Promise.all([...files].map(([file, content]) => writeFile(resolve(root, file), content)));
  return breakingChanges(previous, records);
}
