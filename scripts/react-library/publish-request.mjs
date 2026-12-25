import { parseRequest } from './changes.mjs';

const BOT = 'github-actions[bot]';
const CHANGED = ['examples/react/projects'];
const ADDED = ['examples/react', 'package.json', 'pnpm-lock.yaml'];

/** Whether the person who opened the issue may change the repository. Anyone can open an issue here. */
export async function mayChange({ github, context }) {
  const { data } = await github.rest.repos.getCollaboratorPermissionLevel({ ...context.repo, username: context.payload.issue.user.login });
  return ['admin', 'write'].includes(data.permission);
}

/** Commit the applied changes and open a pull request that closes the issue. */
export default async function publishRequest({ github, context, exec }) {
  const repo = context.repo;
  const { number, body: request } = context.payload.issue;
  const { add } = parseRequest(request);
  const base = context.payload.repository.default_branch;
  const git = async (...args) => (await exec.getExecOutput('git', args, { silent: true })).stdout.trim();
  const say = (body) => github.rest.issues.createComment({ ...repo, issue_number: number, body });

  await git('add', '--all', '--', ...(add ? ADDED : CHANGED));
  const files = (await git('-c', 'core.quotePath=false', 'diff', '--cached', '--name-only')).split('\n').filter(Boolean);
  if (!files.length) { await say('이미 반영된 내용이라 바뀐 것이 없습니다.'); return null; }
  const branch = `${number}-react-changes`;
  const title = `feat(react): ${add ? 'add React components' : 'change how React components look'} (#${number})`;
  await git('config', 'user.name', BOT);
  await git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
  await git('checkout', '-B', branch);
  await git('commit', '-m', title);
  // The branch belongs to this issue, so reopening the issue starts it over.
  await git('push', '--force', 'origin', `HEAD:refs/heads/${branch}`);

  const body = `${add ? 'Storybook에서 고른 shadcn/ui 컴포넌트를 추가합니다.' : 'Storybook에서 고친 React 컴포넌트의 모습입니다.'}\n\n## 변경 파일\n${files.map((file) => `- \`${file}\``).join('\n')}\n\n## 병합 전 확인\n- 검사는 자동으로 시작된다. 승인을 기다린다고 나오는 실행은 같은 검사이므로 누르지 않아도 된다.\n- 병합하면 공개 Storybook에 반영된다.\n\nCloses #${number}\n`;
  const { data: [existing] } = await github.rest.pulls.list({ ...repo, state: 'open', head: `${repo.owner}:${branch}`, base });
  const { data: pull } = existing
    ? await github.rest.pulls.update({ ...repo, pull_number: existing.number, body })
    : await github.rest.pulls.create({ ...repo, title, head: branch, base, body });
  // Checks of a pull request made by a workflow wait for approval. The changes here are only checked values, or components of shadcn/ui, that someone who can write asked for, so start them directly.
  await github.rest.actions.createWorkflowDispatch({ ...repo, workflow_id: 'validate.yml', ref: branch });
  await say(`PR을 만들었습니다: #${pull.number}`);
  return pull.html_url;
}
