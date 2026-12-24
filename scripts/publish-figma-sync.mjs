import { readFile } from 'node:fs/promises';

const BOT = 'github-actions[bot]';

/**
 * Commit the applied sync result and open or refresh its pull request.
 * One open issue names the branch, so repeated runs update the same pull request. Syncs share one issue,
 * and each added Figma file { fileKey, projectName, fileName } has its own.
 */
export default async function publishFigmaSync({ github, context, core, exec, paths, summaryPath, added = null }) {
  const repo = context.repo;
  const base = context.payload.repository.default_branch;
  const summary = await readFile(summaryPath, 'utf8');
  const project = added?.projectName.replace(/[\r\n`@]+/g, ' ').trim();
  const kind = added ? {
    issue: `Figma 프로젝트 추가 (${added.fileKey})`,
    purpose: `Figma 프로젝트 \`${project}\`를 동기화 대상에 추가한다.`,
    branch: 'figma-add',
    title: `add ${project} project`,
  } : {
    issue: 'Figma 변경 동기화',
    purpose: 'Figma에서 바뀐 토큰과 컴포넌트를 저장소에 반영한다.',
    branch: 'figma-sync',
    title: 'sync design changes',
  };
  const git = async (...args) => (await exec.getExecOutput('git', args, { silent: true })).stdout.trim();

  const issues = await github.paginate(github.rest.issues.listForRepo, { ...repo, state: 'open', creator: BOT, per_page: 100 });
  let issue = issues.find((item) => item.title === kind.issue && !item.pull_request);
  issue ??= (await github.rest.issues.create({
    ...repo,
    title: kind.issue,
    body: `## 목적\n${kind.purpose}\n\n## 변경 범위\n- \`figma-sync.config.json\`에 등록된 Figma 파일의 프로젝트별 토큰과 생성 파일\n\n## 완료 조건\n- Figma와 Storybook 미리보기를 비교하고 PR을 병합한다.\n\nStorybook의 Figma 동기화에서 자동으로 만든 이슈다.`,
  })).data;
  const branch = `${issue.number}-${kind.branch}`;
  const title = `feat(figma): ${kind.title} (#${issue.number})`;

  const remote = (await git('ls-remote', '--heads', 'origin', `refs/heads/${branch}`)).split(/\s/)[0];
  if (remote) {
    await git('fetch', '--no-tags', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`, `+refs/heads/${base}:refs/remotes/origin/${base}`);
    const authors = (await git('log', '--format=%an', `origin/${base}..origin/${branch}`)).split('\n').filter(Boolean);
    if (authors.some((author) => author !== BOT)) {
      throw new Error(`${branch} has commits that were not made by Figma sync. Merge or close its pull request and issue #${issue.number}, then sync again.`);
    }
  }

  await git('config', 'user.name', BOT);
  await git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
  await git('checkout', '-B', branch);
  await git('add', '--all', '--', ...paths);
  await git('commit', '-m', title);
  // Skip the push when the branch already holds this result, so checks and reviews are not reset.
  const same = remote
    && await git('rev-parse', 'HEAD^{tree}') === await git('rev-parse', `${remote}^{tree}`)
    && await git('rev-parse', 'HEAD^') === await git('rev-parse', `${remote}^`);
  if (!same) await git('push', `--force-with-lease=refs/heads/${branch}:${remote}`, 'origin', `HEAD:refs/heads/${branch}`);

  const body = `${summary}
## 병합 전 확인

- 자동으로 만든 PR의 CI는 승인해야 시작된다. **Approve workflows to run**을 누른다.
- Figma와 Storybook 미리보기를 비교한다.
- \`src/\`의 수동 작성 컴포넌트와 CSS는 동기화 대상이 아니다.

[동기화 실행 기록](${context.serverUrl}/${repo.owner}/${repo.repo}/actions/runs/${context.runId})

Closes #${issue.number}
`;
  const { data: [existing] } = await github.rest.pulls.list({ ...repo, state: 'open', head: `${repo.owner}:${branch}`, base });
  const { data: pull } = existing
    ? await github.rest.pulls.update({ ...repo, pull_number: existing.number, body })
    : await github.rest.pulls.create({ ...repo, title, head: branch, base, body });
  core.notice(pull.html_url, { title: 'Figma sync PR' });
  return pull.html_url;
}
