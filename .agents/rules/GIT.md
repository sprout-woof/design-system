<!-- Read always before work: issue, branch, commit, PR, and release rules. -->
# 형상 관리 규칙

적용 저장소: `sprout-woof/design-system`(공개), `sprout-woof/app`(비공개). 각 저장소에 이 문서를 둔다. 시스템 구조는 `.agents/docs/ARCHITECTURE.md`에서 관리한다.

## 1. 브랜치와 배포

```mermaid
flowchart LR
  I["Issue"] --> B["기본 브랜치에서 작업 브랜치 생성"]
  B --> P["작업 PR → 기본 브랜치"]
  P --> D["dev 서버 검증"]
  D --> R["릴리즈 PR → main"]
  R --> T["버전 태그 · GitHub Release"]
```

- 장기 브랜치는 `dev`와 `main`이다. 현재 GitHub 기본 브랜치는 `dev`로 둔다.
- 기능·수정 브랜치는 저장소의 **기본 브랜치**에서 만든다. GitHub 이슈의 브랜치 생성 버튼은 기본 브랜치에서 시작한다. 로컬에서는 기본 브랜치를 최신 상태로 만든 뒤 새 브랜치를 만든다. 작업 PR도 기본 브랜치를 대상으로 하고, 검증 후 squash merge한다. 현재 `app/dev`를 개발 서버에 배포한다.
- 릴리즈 PR은 `dev`에서 `main`으로 보낸다. 이 PR은 merge commit으로 병합해 두 브랜치의 조상을 유지한다. 병합 뒤 `main`에만 추가된 변경이 있으면 다시 `dev`에 반영한다.
- `dev`와 `main`에 직접 푸시하거나 강제 푸시하지 않는다. GitHub 요금제가 허용하는 범위에서 PR과 상태 검사를 브랜치 규칙으로 강제한다. 혼자 관리하는 초기에는 필수 승인 리뷰 인원을 설정하지 않는다.

## 2. Issue와 작업 브랜치

- 기능, 버그, Figma 동기화 묶음마다 해당 저장소에 Issue를 만든다. 최소한 **목적, 변경 범위, 완료 조건**을 적는다.
- 이슈 화면의 **Create a branch** 또는 `gh issue develop 123 --checkout`으로 이슈에 연결된 브랜치를 만든다. 이름을 따로 지정하지 않으면 GitHub가 이슈 번호와 제목으로 이름을 만든다. 기본 브랜치(`dev`)에서 생성한다. 브랜치명은 `123-title`처럼 이슈 번호로 시작하며, 별도의 `feat/` 접두사는 요구하지 않는다. 자동화에서는 GitHub GraphQL의 [`createLinkedBranch`](https://docs.github.com/en/graphql/reference/issues#createlinkedbranch)를 사용한다. `name`을 생략하면 이슈 번호와 제목으로 이름이 생성된다.
- 작업 PR 본문에 `Closes #123`을 적는다. 현재 기본 브랜치인 `dev`에 병합되면 Issue가 닫힌다. 릴리즈 PR에는 포함된 Issue 번호를 릴리즈 노트로 기록한다.

## 3. 커밋과 PR 제목

Conventional Commits 형식인 `type(scope): 요약`을 사용한다. 작업 PR 제목도 같은 형식으로 쓰고, squash merge 시 최종 커밋 제목으로 사용한다.

```text
feat(tokens): add brand colors (#123)
fix(renderer): correct alpha mask (#124)
docs(architecture): clarify DB import flow (#125)
chore(ci): validate component JSON (#126)
```

기본 타입은 `feat`, `fix`, `docs`, `chore`다. 제목 끝의 `#번호`는 브랜치의 이슈 번호와 일치해야 한다. 호환성이 깨지는 변경은 `feat(renderer)!: change mask format (#123)`처럼 `!`를 붙이고 본문에 `BREAKING CHANGE:`와 적용 방법을 적는다.

## 4. 로컬 Git 훅

- 버전 관리할 `.agents/hooks/pre-commit`은 `main`·`dev` 직접 커밋을 막고 브랜치 이름이 `123-title`처럼 이슈 번호로 시작하는지 검사한다.
- `.agents/hooks/commit-msg`는 Conventional Commits 제목과 끝의 `(#123)`이 브랜치 이슈 번호와 일치하는지 검사한다.
- 각 저장소를 만든 뒤 `git config core.hooksPath .agents/hooks`로 훅을 켠다. 첫 커밋과 `dev` 브랜치를 만든 다음 설정한다.
- Git은 브랜치가 **어느 브랜치에서 생성됐는지**를 확정적으로 기록하지 않는다. 따라서 pre-commit 훅은 기본 브랜치에서 분기했는지 증명할 수 없다. 이슈 브랜치 생성이나 로컬 작업 절차로 기준 브랜치를 맞추고, CI는 작업 PR의 대상이 기본 브랜치인지 검사한다. 릴리즈 PR은 현재 `dev → main`만 허용한다.
- 로컬 훅은 `--no-verify`로 건너뛸 수 있으므로 GitHub PR 검사와 브랜치 규칙을 최종 관문으로 둔다.

## 5. PR 확인

- `design-system`: JSON 형식, 원본 ID·자식 ID 참조, React 미리보기를 확인한다. Figma 동기화는 토큰·컴포넌트 JSON 변경 PR을 `dev`로 만든다.
- `app`: Rust·React 빌드와 관련 검사를 확인한다. API·DB 동작이 바뀌면 개발 서버에서 확인한다.
- DB의 페이지 배치나 기존 action 값만 바뀐 경우 Git PR은 만들지 않는다. 관리자 화면에서 새 DB 버전을 미리보고 활성화한다.
- 자동 작업이 `GITHUB_TOKEN`으로 만든 PR의 CI는 GitHub에서 실행 승인이 필요할 수 있다. 해당 PR의 검사 상태를 확인한 뒤 병합한다.

## 6. 릴리즈 노트와 버전

- `app`과 `design-system`은 각자 버전을 관리한다. 첫 릴리즈는 `v0.1.0`으로 시작한다. 한 PR이 병합될 때마다 버전을 올리지 않고, `dev → main` 릴리즈에 포함된 작업 PR 중 가장 큰 변경을 기준으로 다음 버전을 정한다.
- `0.x` 단계의 프로젝트 규칙: `feat`가 있으면 minor(`0.1.2 → 0.2.0`), `fix`만 있으면 patch(`0.1.2 → 0.1.3`)를 올린다. `docs`·`chore`만 있고 배포할 결과물이 바뀌지 않으면 릴리스를 만들지 않는다. 여러 변경이 있으면 minor가 patch보다 우선한다.
- `!` 또는 `BREAKING CHANGE:`가 붙은 호환성 변경은 `0.x`에서는 minor로 올리고 릴리즈 노트에 이전 버전에서 옮기는 방법을 적는다. `v1.0.0` 이후에는 SemVer에 따라 major로 올린다. 이 `0.x` 매핑은 초기 개발을 위한 프로젝트 관례다.
- DB의 페이지 배치·action 변경은 코드 릴리즈 버전에 포함하지 않는다. `design-system`의 디자인 JSON만 동기화한 경우도 새 태그 대신 적용한 Git 커밋 SHA를 기록한다. 렌더러 코드나 배포 산출물이 바뀔 때 릴리즈 버전을 올린다.
- 릴리즈 PR 제목은 `release: v0.1.0` 형식으로 한다. 본문에는 **변경 사항, 포함된 Issue, DB 동기화 순서, 확인 결과**를 적는다. 이 본문을 릴리즈 노트의 원본으로 사용한다.
- 각 저장소에 `.github/PULL_REQUEST_TEMPLATE/release.md`로 본문 양식을 둔다. `.github/workflows/release.yml`은 `dev → main` PR이 병합되면 제목의 버전을 태그로 만들고 PR 본문을 GitHub Release 내용으로 게시한다. 본문을 임의 명령으로 실행하지 않고 텍스트로만 처리한다.
- GitHub의 `.github/release.yml`은 자동 릴리즈 노트의 분류 설정 파일이다. 이 흐름에서는 `main`에 병합되는 것이 릴리즈 PR 하나이므로, 개별 `dev` 작업 PR을 모두 모으는 수단으로 사용하지 않는다.
- `design-system`의 렌더러 코드가 바뀐 릴리즈는 `app`에서 의존성 버전 갱신 PR을 만든다. 디자인 JSON만 바뀌면 새로 빌드하지 않고, `app`의 UI 데이터 동기화로 DB에 적용한다.
- 개발 서버의 UI 데이터 동기화는 `design-system/dev`의 선택한 커밋 SHA를 적용한다. 적용한 SHA를 가져온 DB 행의 `contents`에 기록한다. DB 동기화만으로 `app` Git PR을 만들지 않는다.
