<!-- Read always before work: issue, branch, commit, PR, and release rules. -->
# 형상 관리 규칙

적용 저장소: `sprout-woof/design-system`.

## 1. 브랜치와 PR

장기 브랜치는 `main` 하나다. GitHub 기본 브랜치도 `main`으로 둔다. 기능·수정·Figma 동기화 작업은 Issue를 만든 뒤 최신 `main`에서 이슈 작업 브랜치를 생성한다. 작업 PR은 `main`을 대상으로 하고, 검증 후 squash merge한다. `main`에 직접 커밋하거나 강제 푸시하지 않는다.

각 Issue에는 최소한 목적, 변경 범위, 완료 조건을 적는다. 이슈 화면의 **Create a branch** 또는 `gh issue develop 123 --checkout`으로 연결된 브랜치를 만든다. 브랜치명은 `123-title`처럼 이슈 번호로 시작한다. 작업 PR 본문에는 `Closes #123`을 적는다.

Git은 브랜치가 어느 브랜치에서 생성됐는지 확정적으로 기록하지 않는다. 로컬에서는 작업 전 `main`을 최신 상태로 만들고, PR에서 대상 브랜치를 확인한다.

## 2. 커밋과 PR 제목

Conventional Commits 형식인 `type(scope): 요약 (#이슈번호)`를 사용한다. 작업 PR 제목도 같은 형식으로 쓰고 squash merge 제목으로 사용한다.

```text
feat(button): add Figma primary button (#123)
fix(renderer): correct alpha mask (#124)
docs(figma): clarify token extraction (#125)
chore(ci): validate component JSON (#126)
```

기본 타입은 `feat`, `fix`, `docs`, `chore`다. 호환성이 깨지는 변경은 `!`를 붙이고 본문에 `BREAKING CHANGE:`와 적용 방법을 적는다.

## 3. 로컬 Git 훅

`.agents/hooks/pre-commit`은 `main` 직접 커밋과 이슈 번호 없는 브랜치를 막는다. `.agents/hooks/commit-msg`는 제목 형식과 브랜치 이슈 번호의 일치를 검사한다. `git config core.hooksPath .agents/hooks`로 훅을 켠다. 로컬 훅은 건너뛸 수 있으므로 GitHub PR 검사와 브랜치 규칙을 최종 관문으로 둔다.

## 4. 확인과 릴리스

PR에서는 JSON 형식, 원본 ID·자식 ID 참조, React 타입 검사·빌드·미리보기를 확인한다. Figma 동기화도 토큰·컴포넌트 JSON 변경 PR을 `main`으로 보낸다.

첫 코드 릴리스는 `v0.1.0`이다. 릴리스할 때 `main`의 검증된 커밋에 버전 태그를 만들고 GitHub Release에 변경 사항, 포함된 Issue, 확인 결과를 기록한다. `0.x` 단계에서는 `feat`가 있으면 minor, `fix`만 있으면 patch를 올린다. 호환성이 깨지는 변경은 minor로 올리고 이전 버전에서 옮기는 방법을 적는다. `v1.0.0` 이후에는 SemVer에 따른다.

디자인 JSON만 바뀌면 새 코드 릴리스 대신 적용한 `main` 커밋 SHA를 기록한다. 렌더러 코드나 배포 산출물이 바뀌면 새 릴리스 버전을 만든다. 앱은 승인된 `design-system/main` 커밋 SHA의 UI 데이터를 동기화한다. 렌더러가 바뀐 릴리스는 앱의 의존성 버전을 갱신한다.
