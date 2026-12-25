#!/usr/bin/env node
/** pnpm react:add <project>: list the components, or add the named ones to the project. */
import { addComponents, listComponents } from './library.mjs';

const [project, ...names] = process.argv.slice(2).map((text) => text.normalize('NFC'));
const action = names.length
  ? addComponents(project, names).then((added) => console.log(added.length ? `${project}에 추가: ${added.join(', ')}` : '이미 추가된 컴포넌트입니다.'))
  : listComponents(project).then((all) => all.forEach(({ name, added }) => console.log(`${added ? '✓' : ' '} ${name}`)));
action.catch((error) => { console.error(error.stderr?.trim() || error.message); process.exitCode = 1; });
