// Changes travel as a JSON merge patch: only what differs, and null for what goes back to the original.
// { theme: { border: '#112233' }, components: { Dialog: { 'dialog-title': { text: null } } }, instances: { 'Dialog/new-1': '삭제 확인' } }
// Used by the workflow and in the browser, so it must not import Node modules.
const isGroup = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** What turns one set of overrides into another. */
export function createPatch(from, to) {
  return Object.fromEntries([...new Set([...Object.keys(from ?? {}), ...Object.keys(to ?? {})])].flatMap((name) => {
    const [before, after] = [from, to].map((group) => isGroup(group) && Object.hasOwn(group, name) ? group[name] : undefined);
    if (isGroup(after)) {
      const patch = createPatch(isGroup(before) ? before : {}, after);
      return Object.keys(patch).length ? [[name, patch]] : [];
    }
    if (before === after || (after === undefined && isGroup(before) && !Object.keys(before).length)) return [];
    return [[name, after ?? null]];
  }));
}

export function mergePatch(target, patch) {
  const result = new Map(Object.entries(isGroup(target) ? target : {}));
  for (const [name, value] of Object.entries(patch)) {
    if (value === null) result.delete(name);
    else result.set(name, isGroup(value) ? mergePatch(result.get(name), value) : value);
  }
  return Object.fromEntries(result);
}
export const isEmpty = (patch) => !Object.keys(patch).length;

const TITLE = 'React 수정: ';
/** The block to put in the issue. */
export const requestBlock = (project, changes) => `\`\`\`json\n${JSON.stringify({ project, changes }, null, 1)}\n\`\`\``;
const issueUrl = (repository, project, block) => `https://github.com/${repository}/issues/new?${new URLSearchParams({
  title: `${TITLE}${project}`,
  body: `## 목적\nStorybook에서 고친 React 컴포넌트의 모습을 저장소에 반영한다.\n\n## 변경 범위\n${block}\n\n## 완료 조건\n- 자동으로 만들어진 PR을 확인하고 병합한다.\n`,
})}`;

/** The address of a new issue that holds the changes, which the workflow turns into a pull request. pasted: they are too long for an address. */
export function requestIssue(repository, project, changes) {
  const url = issueUrl(repository, project, requestBlock(project, changes));
  return url.length <= 7000 ? { url, pasted: false } : { url: issueUrl(repository, project, '(여기에 복사된 내용을 붙여 넣으세요)'), pasted: true };
}

export function parseRequest(body) {
  const text = (body ?? '').replaceAll('\r\n', '\n').match(/```json\n([^]*?)\n```/)?.[1];
  if (!text) throw new Error('이슈에 바꾼 내용(json)이 없습니다.');
  let request;
  try { request = JSON.parse(text); } catch { throw new Error('이슈의 json을 읽을 수 없습니다.'); }
  if (typeof request?.project !== 'string' || !isGroup(request.changes)) throw new Error('이슈의 json 형식이 다릅니다.');
  return request;
}
