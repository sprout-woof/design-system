import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';
import { LIBRARY, readLibrary, ROOT, writeLibrary } from './files.mjs';
import { projectFolders, updateProjects } from './projects.mjs';
import { componentList, localImports, readRegistry, STYLE } from './registry.mjs';
import { pascal, story } from './story.mjs';

const run = promisify(execFile);
async function checkProject(root, project) {
  const projects = await projectFolders(root);
  if (!projects.includes(project)) throw new Error(`"${project ?? ''}"은(는) 없는 프로젝트입니다. 프로젝트: ${projects.join(', ')}`);
}

/** Every component that can be added, whether the project already has it, and where to see it. */
export async function listComponents(project, { root = ROOT, read = readRegistry } = {}) {
  await checkProject(root, project);
  const [index, { projects }] = await Promise.all([read('index'), readLibrary(root)]);
  return componentList(index, projects[project] ?? []);
}

function packages(source) {
  return [...source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)].map(([, path]) => path)
    .filter((path) => !path.startsWith('.')).map((path) => path.split('/').slice(0, path.startsWith('@') ? 2 : 1).join('/'));
}

/** lockfileOnly: only write package.json and the lockfile, so no code of a package reaches this computer. */
export const installPackages = (root, { lockfileOnly = false } = {}) => (specs) => run('pnpm', ['add', ...(lockfileOnly ? ['--lockfile-only', '--ignore-scripts'] : []), ...specs], { cwd: root });

/**
 * Show components in a project. Those that no project had yet are first copied into examples/react with what they use and their examples,
 * and the npm packages they import are installed. Files that already exist stay as they are, because they may have been edited.
 */
export async function addComponents(project, names, { root = ROOT, read = readRegistry, install = installPackages(root) } = {}) {
  const available = new Set((await listComponents(project, { root, read })).map(({ name }) => name));
  // Gives a project that is not in the list yet its first components.
  await updateProjects(root);
  const library = await readLibrary(root);
  const added = [...new Set(names)].filter((name) => !library.projects[project].includes(name));
  const wanted = added.filter((name) => !library.components.includes(name));
  for (const name of added) if (!available.has(name)) throw new Error(`shadcn/ui에서 "${name}"을(를) 추가할 수 없습니다.`);
  if (!added.length) return [];

  const files = new Map();
  const versions = new Map();
  const items = new Map();
  const load = (name) => {
    if (!items.has(name)) items.set(name, read(`styles/${STYLE}/${name}`));
    return items.get(name);
  };
  /** Collect one registry item with everything it uses; returns the names of the components among them. */
  async function collect(name, target, seen = new Set()) {
    if (seen.has(name)) return seen;
    seen.add(name);
    const item = await load(name);
    for (const spec of item.dependencies ?? []) {
      const [, bare, version] = spec.match(/^((?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*)(?:@([a-z0-9.^~*-]+))?$/i) ?? [];
      if (!bare) throw new Error(`${name}: "${spec}"은(는) 올바른 패키지 이름이 아닙니다.`);
      if (version) versions.set(bare, version);
    }
    for (const file of item.files) {
      const [, kind, base] = file.path.match(/\/(ui|hooks|lib|examples)\/([a-z0-9-]+\.tsx?)$/) ?? [];
      if (!base) throw new Error(`${name}: 알 수 없는 파일 ${file.path}`);
      files.set(target ?? `${kind}/${base}`, localImports(file.content));
    }
    // The declared list is incomplete for some examples, so follow the imports too.
    const imported = item.files.flatMap(({ content }) => [...content.matchAll(/['"]@\/registry\/[^/'"]+\/(?:ui|hooks|lib)\/([a-z0-9-]+)['"]/g)].map(([, dependency]) => dependency));
    for (const dependency of new Set([...item.registryDependencies ?? [], ...imported])) {
      if (!/^[a-z0-9-]+$/.test(dependency)) throw new Error(`${name}: 알 수 없는 컴포넌트 ${dependency}`);
      await collect(dependency, null, seen);
    }
    return seen;
  }
  for (const name of wanted) {
    const used = await collect(name, null);
    await collect(`${name}-demo`, `demos/${name}.tsx`, used);
    files.set(`${pascal(name)}.stories.tsx`, story(name, used));
  }
  for (const [file, source] of files) {
    const missing = source.match(/['"](@\/[^'"]+)['"]/)?.[1] ?? packages(source).find((name) => name === 'next');
    if (missing) throw new Error(`${file}: "${missing}"이(가) 필요해 이 저장소에서는 쓸 수 없습니다.`);
  }

  const { dependencies = {}, devDependencies = {} } = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
  const installed = { ...dependencies, ...devDependencies };
  const missing = [...new Set([...files.values()].flatMap(packages))].filter((name) => !(name in installed));
  for (const name of missing) if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(name)) throw new Error(`"${name}"은(는) 올바른 패키지 이름이 아닙니다.`);
  if (missing.length) await install(missing.map((name) => versions.has(name) ? `${name}@${versions.get(name)}` : name));

  // Stories last, so Storybook never opens one whose files are missing.
  for (const [file, source] of [...files].sort(([a], [b]) => a.endsWith('.stories.tsx') - b.endsWith('.stories.tsx'))) {
    const path = resolve(root, LIBRARY, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, source, { flag: 'wx' }).catch((error) => { if (error.code !== 'EEXIST') throw error; });
  }
  library.components = [...library.components, ...wanted].sort();
  library.projects[project] = [...library.projects[project], ...added].sort();
  await writeLibrary(root, library);
  await updateProjects(root);
  return added;
}
