# Agent 문서 읽기 규칙

- 다른 작업에 앞서 `.agents/rules/GIT.md` 전체를 항상 읽는다.

| 작업 | 읽을 파일 |
| --- | --- |
| 저장소 경계·역할 변경 | `.agents/docs/ARCHITECTURE.md` |
| Figma 추출·디자인 데이터·동기화 변경 | `.agents/docs/FIGMA_SYNC.md` |
| Git 훅 변경 | `.agents/hooks/pre-commit`, `.agents/hooks/commit-msg` 중 관련 파일 |

- 관련 없는 상세 문서는 읽지 않는다. 파일 상단 주석은 읽기 조건을 설명하며 자동으로 내용을 선택해 주지 않는다.
- 에이전트용 문서를 추가하거나 옮기면 이 표의 경로와 읽기 조건을 함께 수정한다.
- `design-system`과 `app` 저장소를 만들 때는 각 저장소 루트에 이 `AGENTS.md`와 필요한 `.agents/` 문서를 함께 둔다.
