// Apply the changes, or add the components, of the issue that started the workflow to this working copy.
import { appendFile, readFile } from 'node:fs/promises';
import { parseRequest } from './changes.mjs';
import { ROOT } from './files.mjs';
import { addComponents, installPackages } from './library.mjs';
import { applyChanges } from './projects.mjs';

try {
  const { issue } = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const { project, changes, add } = parseRequest(issue.body);
  if (add) await addComponents(project, add, { install: installPackages(ROOT, { lockfileOnly: true }) });
  else await applyChanges(project, changes);
} catch (error) {
  console.error(error);
  await appendFile(process.env.GITHUB_OUTPUT, `error=${(error.stderr?.trim() || error.message).replace(/\s+/g, ' ')}\n`);
  process.exitCode = 1;
}
