<!-- Read always before work: issue, branch, commit, PR, and release rules. -->
# 형상 관리 규칙

적용 저장소: `sprout-woof/design-system`.

## 1. 브랜치와 PR

장기 브랜치는 `main` 하나다. GitHub 기본 브랜치도 `main`으로 둔다. 기능·수정·Figma 동기화 작업은 Issue를 만든 뒤 최신 `main`에서 이슈 작업 브랜치를 생성한다. 작업 PR은 `main`을 대상으로 하고, 검증 후 squash merge한다. `main`에 직접 커밋하거나 강제 푸시하지 않는다.

로컬 변환기 실험과 검증에는 Issue·PR을 만들지 않는다. 저장소에 반영하기로 한 변경에만 아래 Issue·브랜치·PR 흐름을 적용한다.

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

PR을 만들기 직전에 작업 브랜치가 분기한 기준 브랜치를 최신 상태로 가져오고, `git log --oneline origin/<기준-브랜치>..HEAD`로 커밋 이력을 확인한다. 기준 브랜치는 PR 대상 브랜치와 같아야 한다. 같은 기능의 구현·후속 수정·검증 과정에서 생긴 커밋은 하나의 논리적 변경으로 묶고, 빌드 설정·Figma 변환·CI처럼 목적이 다른 변경은 구분한다. 커밋 개수만으로 묶을지 결정하지 않는다. 이미 푸시한 작업 브랜치의 이력을 정리했다면 `--force-with-lease`로 해당 브랜치만 갱신하고 PR의 변경 파일과 검사를 다시 확인한다.

이 점검은 PR 작성자가 수행한다. Git 훅에는 PR 생성 전 실행 지점이 없고, CI는 커밋의 의미가 같은지 판단할 수 없으므로 커밋 수 제한이나 자동 병합 검사를 두지 않는다.

## 3. 로컬 Git 훅

`.agents/hooks/pre-commit`은 `main` 직접 커밋과 이슈 번호 없는 브랜치를 막는다. `.agents/hooks/commit-msg`는 제목 형식과 브랜치 이슈 번호의 일치를 검사한다. `git config core.hooksPath .agents/hooks`로 훅을 켠다. 로컬 훅은 건너뛸 수 있으므로 GitHub PR 검사와 브랜치 규칙을 최종 관문으로 둔다.

컴포넌트 이름 검사는 커밋 훅이 아니라 PR CI에서 실행한다. 자동화가 API로 커밋하면 로컬 훅을 거치지 않기 때문이다. PR은 이름 검사와 빌드가 통과해야 병합한다. `main` 규칙은 PR의 리뷰 대화를 모두 해결한 뒤 squash merge하도록 요구하며, 필수 승인 인원은 0명이다. 일반 리뷰 본문보다 해결 가능한 코드 리뷰 스레드에 디자인 검사 의견을 남긴다. `GITHUB_TOKEN`으로 자동 생성한 PR의 검사는 승인 대기 상태가 될 수 있으므로 검사 실행·결과를 확인한다.


## 4. 확인과 릴리스

PR에서는 JSON 형식, 원본 ID·자식 ID 참조, React 타입 검사·빌드·미리보기를 확인한다. Figma 동기화도 토큰·컴포넌트 JSON 변경 PR을 `main`으로 보낸다.

첫 코드 릴리스는 `v0.1.0`이다. 릴리스할 때 `main`의 검증된 커밋에 버전 태그를 만들고 GitHub Release에 변경 사항, 포함된 Issue, 확인 결과를 기록한다. `0.x` 단계에서는 `feat`가 있으면 minor, `fix`만 있으면 patch를 올린다. 호환성이 깨지는 변경은 minor로 올리고 이전 버전에서 옮기는 방법을 적는다. `v1.0.0` 이후에는 SemVer에 따른다.

디자인 JSON만 바뀌면 새 코드 릴리스 대신 적용한 `main` 커밋 SHA를 기록한다. 단, 공개 컴포넌트를 삭제하면 JSON 변경만 있어도 호환성이 깨지는 변경으로 처리해 `0.x`에서는 minor 버전을 올리고 릴리스 노트에 제거 대상과 이전 방법을 적는다. 렌더러 코드나 배포 산출물이 바뀌면 새 릴리스 버전을 만든다. 앱은 승인된 `design-system/main` 커밋 SHA의 UI 데이터를 동기화한다. 렌더러가 바뀐 릴리스는 앱의 의존성 버전을 갱신한다.

React 패키지는 릴리스마다 변경 불가능한 버전으로 배포하고, 앱은 `0.1.0`처럼 정확한 버전을 지정한다(`^`, `~` 범위를 쓰지 않는다). Figma 이름 변경으로 생성된 React export 이름이 바뀌면 호환성 변경으로 취급해 새 버전을 낸다. 앱이 의존성 버전을 갱신하기 전에는 구 버전을 계속 사용할 수 있어야 한다. 현재 `0.0.0` 패키지는 로컬 실험용이며 아직 배포하지 않는다.
