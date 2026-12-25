import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { projectName } from '../../react-library/projects.mjs';

export const TOKEN_STORIES = 'examples/tokens';
const SUFFIX = '.stories.tsx';

/** One story for each kind of token, in this order. The components are in examples/tokens/TokenPage.tsx. */
const KINDS = [['color', 'Colors', '색상'], ['typography', 'Typography', '글꼴'], ['dimension', 'Sizes', '간격과 반경']];

function tokenTypes(tokens) {
  if (!tokens || typeof tokens !== 'object') return [];
  return tokens.$type ? [tokens.$type] : Object.entries(tokens).flatMap(([key, entry]) => key.startsWith('$') ? [] : tokenTypes(entry));
}

function tokenStory(directory, project, tokens) {
  const types = new Set(tokenTypes(tokens));
  const kinds = KINDS.filter(([type]) => types.has(type));
  if (!kinds.length) return null;
  return `// Made by scripts/figma/output/token-stories.mjs. The values are in design-data.
import type { Meta, StoryObj } from '@storybook/react-vite';
import tokens from ${JSON.stringify(`../../design-data/${directory}/tokens.json`)};
import { ${kinds.map(([, component]) => component).join(', ')} } from './TokenPage';

const meta = {
  title: ${JSON.stringify(`${project.replaceAll('/', '／').trim()}/디자인 토큰`)},
  parameters: { controls: { disable: true }, docs: { description: { component: 'Figma에서 동기화한 값입니다. Figma에서 고친 뒤 동기화하면 바뀝니다.' } } },
} satisfies Meta;
export default meta;

${kinds.map(([, component, label]) => `export const ${component}Story: StoryObj = { name: '${label}', render: () => <${component} tokens={tokens} /> };\n`).join('')}`;
}

/** Make a token page for every project in design-data, and remove the pages of projects that are gone. */
export async function updateTokenStories(root) {
  const folders = (await readdir(resolve(root, 'design-data'), { withFileTypes: true }).catch(() => [])).filter((item) => item.isDirectory());
  const files = new Map();
  for (const { name } of folders) {
    const source = await readFile(resolve(root, 'design-data', name, 'tokens.json'), 'utf8').catch(() => null);
    const text = source && tokenStory(name.normalize('NFC'), await projectName(root, name), JSON.parse(source));
    if (text) files.set(`${name.normalize('NFC')}${SUFFIX}`, text);
  }
  const directory = resolve(root, TOKEN_STORIES);
  await mkdir(directory, { recursive: true });
  const old = (await readdir(directory)).filter((file) => file.endsWith(SUFFIX) && !files.has(file.normalize('NFC')));
  await Promise.all(old.map((file) => rm(resolve(directory, file))));
  await Promise.all([...files].map(([file, text]) => writeFile(resolve(directory, file), text)));
}
