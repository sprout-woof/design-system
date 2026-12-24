#!/usr/bin/env node
/** pnpm react:add: list the components, or add the named ones. */
import { addComponents, listComponents } from './library.mjs';

const names = process.argv.slice(2);
const action = names.length
  ? addComponents(names).then((added) => console.log(added.length ? `추가: ${added.join(', ')}` : '이미 추가된 컴포넌트입니다.'))
  : listComponents().then((all) => all.forEach(({ name, added }) => console.log(`${added ? '✓' : ' '} ${name}`)));
action.catch((error) => { console.error(error.stderr?.trim() || error.message); process.exitCode = 1; });
