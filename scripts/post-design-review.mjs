import { createHash } from 'node:crypto';

export default async function postDesignReview({ github, context, report }) {
  const findings = report.diagnostics;
  if (!findings.length) return;

  const { owner, repo } = context.repo;
  const pull_number = context.issue.number;
  const fingerprint = createHash('sha256')
    .update(context.payload.pull_request.head.sha + JSON.stringify(findings))
    .digest('hex').slice(0, 16);
  const marker = `<!-- design-ci:${fingerprint} -->`;
  const existing = await github.paginate(github.rest.pulls.listReviews, { owner, repo, pull_number });
  if (existing.some((review) => review.body?.includes(marker))) return;

  const files = await github.paginate(github.rest.pulls.listFiles, { owner, repo, pull_number });
  const addedLines = new Map();
  for (const file of files) {
    const lines = new Set();
    let line = 0;
    for (const row of (file.patch ?? '').split('\n')) {
      const hunk = row.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (hunk) { line = Number(hunk[1]); continue; }
      if (row.startsWith('+') && !row.startsWith('+++')) { lines.add(line); line++; }
      else if (row.startsWith(' ') && line) line++;
    }
    addedLines.set(file.filename, lines);
  }
  const comments = findings.filter((finding) =>
    finding.path && finding.line && addedLines.get(finding.path)?.has(finding.line)
  ).map((finding) => ({
    path: finding.path, line: finding.line, side: 'RIGHT',
    body: `**CI · ${finding.check}**\n\n${finding.message}`,
  }));
  const body = [
    'CI에서 다음 경고 또는 실패를 발견했습니다.', marker,
    ...findings.map((finding) => `- **${finding.check}**: ${finding.message}`),
    '', '파일의 변경 줄에 연결되는 항목은 인라인 리뷰에도 표시했습니다.',
  ].join('\n');
  try {
    await github.rest.pulls.createReview({ owner, repo, pull_number, event: 'COMMENT', body, comments });
  } catch (error) {
    if (error.status !== 422 || !comments.length) throw error;
    await github.rest.pulls.createReview({ owner, repo, pull_number, event: 'COMMENT', body });
  }
}
