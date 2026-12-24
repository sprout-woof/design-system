#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, '..');
const REGISTRY = 'https://ui.shadcn.com/r';
const STYLE = 'new-york-v4';
const LIBRARY = 'examples/react/library.json';

// Listed by the registry, but without a component or an example in this style.
const UNAVAILABLE = new Set(['attachment', 'bubble', 'chart', 'code-block', 'direction', 'form', 'marker', 'message', 'message-scroller', 'questionnaire', 'toast', 'trace']);

// What an example expects its app to provide when it uses the component.
const PROVIDERS = {
  // On the page itself, because the preview box in Docs would cut the toast off.
  sonner: { name: 'Toaster', wrap: (story) => `<>${story}{createPortal(<Toaster />, document.body)}</>`, setup: "import { createPortal } from 'react-dom';\n" },
  tooltip: { name: 'TooltipProvider', wrap: (story) => `<TooltipProvider>${story}</TooltipProvider>` },
};

async function readRegistry(path) {
  const response = await fetch(`${REGISTRY}/${path}.json`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`shadcn/ui 목록에서 ${path}을(를) 읽지 못했습니다 (HTTP ${response.status}).`);
  return response.json();
}

const readLibrary = async (root) => JSON.parse(await readFile(resolve(root, LIBRARY), 'utf8'));
const pascal = (name) => name.replace(/(?:^|-)([a-z0-9])/g, (_, letter) => letter.toUpperCase());

/** Every component that can be added, and whether it already is. */
export async function listComponents({ root = ROOT, read = readRegistry } = {}) {
  const [index, { components }] = await Promise.all([read('index'), readLibrary(root)]);
  return index.map(({ name }) => name).filter((name) => /^[a-z0-9-]+$/.test(name) && !UNAVAILABLE.has(name))
    .map((name) => ({ name, added: components.includes(name) }));
}

/** Imports between registry files become relative, so no path alias is needed. */
function localImports(source) {
  return source.replace(/(['"])@\/registry\/[^/'"]+\/(ui|hooks|lib)\/([a-z0-9-]+)\1/g, '$1../$2/$3$1');
}

function packages(source) {
  return [...source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)].map(([, path]) => path)
    .filter((path) => !path.startsWith('.')).map((path) => path.split('/').slice(0, path.startsWith('@') ? 2 : 1).join('/'));
}

function story(name, used) {
  const providers = Object.keys(PROVIDERS).filter((provider) => used.has(provider));
  const element = providers.reduce((inner, provider) => PROVIDERS[provider].wrap(inner), '<Demo />');
  return `import type { Meta, StoryObj } from '@storybook/react-vite';
${providers.map((provider) => PROVIDERS[provider].setup ?? '').join('')}import Demo from './demos/${name}';
import { withTheme } from './theme';
${providers.map((provider) => `import { ${PROVIDERS[provider].name} } from './ui/${provider}';\n`).join('')}
const meta = {
  title: 'React/${pascal(name)}',
  decorators: [withTheme],
  parameters: { docs: { description: { component: 'shadcn/ui: https://ui.shadcn.com/docs/components/${name}' } } },
} satisfies Meta;
export default meta;

export const Example: StoryObj<typeof meta> = { render: () => ${element} };
`;
}

const installPackages = (root) => (specs) => run('pnpm', ['add', '--save-dev', ...specs], { cwd: root });

/**
 * Copy components, what they use, and their examples into examples/react, and install the npm packages they import.
 * Files that already exist stay as they are, because they may have been edited.
 */
export async function addComponents(names, { root = ROOT, read = readRegistry, install = installPackages(root) } = {}) {
  const library = await readLibrary(root);
  const available = new Set((await listComponents({ root, read })).map(({ name }) => name));
  const wanted = [...new Set(names)].filter((name) => !library.components.includes(name));
  for (const name of wanted) if (!available.has(name)) throw new Error(`shadcn/ui에서 "${name}"을(를) 추가할 수 없습니다.`);
  if (!wanted.length) return [];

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
    const path = resolve(root, 'examples/react', file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, source, { flag: 'wx' }).catch((error) => { if (error.code !== 'EEXIST') throw error; });
  }
  library.components = [...library.components, ...wanted].sort();
  await writeFile(resolve(root, LIBRARY), `${JSON.stringify(library, null, 2)}\n`);
  return wanted;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const names = process.argv.slice(2);
  const action = names.length
    ? addComponents(names).then((added) => console.log(added.length ? `추가: ${added.join(', ')}` : '이미 추가된 컴포넌트입니다.'))
    : listComponents().then((all) => all.forEach(({ name, added }) => console.log(`${added ? '✓' : ' '} ${name}`)));
  action.catch((error) => { console.error(error.stderr?.trim() || error.message); process.exitCode = 1; });
}
