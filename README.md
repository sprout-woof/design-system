# design-system

Figma 디자인 토큰·컴포넌트 정의와 React 컴포넌트를 관리합니다. 첫 시험 컴포넌트는 [Figma Button/Primary](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-5)입니다.

```bash
pnpm install
pnpm build
pnpm preview
```

## Storybook

```bash
pnpm storybook
pnpm test:storybook
pnpm storybook:build
```

Storybook의 시험용 컴포넌트는 최상단 `Sample`에 모으고, 그 아래를 용도에 따라 `Actions`(버튼), `Forms`(입력과 선택), `Disclosure`(정보 펼침)로 나눕니다. Figma는 분류명이 아니라 각 Docs의 원본 링크로 표시합니다. Docs에는 제목·설명과 기존 Original·Instance 스토리의 미리보기를 한 번씩 표시합니다. 미리보기용 컴포넌트를 따로 만들지 않으며, 상호작용 검사는 해당 스토리에서 실행합니다. Original에 마우스를 올리면 컴포넌트 경계가 점선으로 표시됩니다. Storybook에 표시하는 모든 컴포넌트는 Figma 원본 노드 링크를 갖습니다. 사이드바 검색으로 컴포넌트를 찾고, 하단 Testing 위젯에서 각 스토리의 렌더링과 지원하는 상호작용을 검사합니다. `pnpm test:storybook`은 Chromium을 사용하므로 처음 실행할 때 `pnpm exec playwright install chromium`으로 브라우저를 설치합니다. PR CI에서도 같은 검사를 실행합니다.

`Forms`에는 TextInput·Checkbox·Select/Native, [Select/Dropdown](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=32-15), [RadioGroup/Default](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=32-27), `Disclosure`에는 Details 샘플이 있습니다. 모두 Figma 노드의 구조와 텍스트를 변환해 생성했습니다. 각 Docs 페이지에 실제 원본 노드 링크를 표시합니다. [이름과 HTML 의미 규칙](./docs/figma-react-mapping.md#컴포넌트-이름과-html-의미)을 참고하세요.

[Figma 원본과 인스턴스 Storybook 스토리](./examples/figma-imports/Sample/o87CApWHofYXTisObUnH6X/Sample/ButtonPrimary.stories.tsx)는 페이지 조회 결과에서 자동 생성했습니다. 변환 결과가 원본과 같은 `19:18`·`29:15`는 원본 React 컴포넌트를 재사용하고, `Instance 29-17`은 Figma `INSTANCE` 노드의 색상 override를 읽어 별도로 렌더링합니다. [manifest](./examples/figma-imports/Sample/o87CApWHofYXTisObUnH6X/Sample/manifest.json)에 원본 컴포넌트 ID와 변경 필드를 기록합니다.

사용할 때 `@sprout-woof/design-system/styles.css`를 한 번 가져온 뒤 `Button`을 렌더링합니다.

```tsx
import { Button } from '@sprout-woof/design-system';
import '@sprout-woof/design-system/styles.css';

<Button onClick={() => console.log('clicked')}>Button</Button>
```

`design-data/`와 `src/Button.tsx`는 처음에 수동으로 옮긴 비교용 시험 구현입니다. 변환을 실행한 뒤 `pnpm preview`를 사용하면 생성된 컴포넌트를 렌더링합니다. 패키지와 CSS는 Vite 8의 library mode로 함께 빌드하며, Vite 8의 번들러는 Rolldown입니다. TypeScript 선언 파일은 `tsc`로 생성합니다.

## Figma → React 변환 스크립트

Figma 개인 액세스 토큰을 설정한 뒤 컴포넌트 노드 URL을 입력하면 TSX와 CSS를 생성합니다.

Figma 속성과 React/CSS의 대응 기준은 [변환 매핑 문서](./docs/figma-react-mapping.md)에 정리했습니다. 실제 매핑 상수는 [`scripts/figma/mappings.mjs`](./scripts/figma/mappings.mjs)에 있습니다. API 조회, 노드 선택, 토큰, 레이아웃 검사, CSS, TSX 생성은 `scripts/figma/`의 각 파일로 나뉩니다.

macOS에서는 Keychain에 토큰을 저장할 수 있습니다. 터미널에서 `security add-generic-password -a "$USER" -s sprout-figma-token -U -w`를 실행하고, 프롬프트가 나타나면 토큰을 입력합니다. 스크립트는 환경변수가 없을 때 Keychain에서 읽습니다. `-w` 뒤에 토큰을 명령 인자로 쓰지 않습니다.

```bash
export FIGMA_ACCESS_TOKEN=...
pnpm convert:figma --url 'https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=0-1' --name 'Button/Primary' --out ./examples/figma-imports --project-name Sample
```

URL 조회는 Figma 파일 메타데이터에서 폴더명(프로젝트 표시명)과 파일명을, 파일 노드의 조상에서 페이지 ID·이름을 함께 가져옵니다. 결과는 `--out/<프로젝트>/<파일 키>/<페이지 이름>/`에 저장되고 페이지별 manifest에는 프로젝트명·파일 키·페이지 ID·노드 ID가 기록됩니다. 같은 위치에 생성한 `*.stories.tsx`는 Storybook에서 프로젝트 → 파일 → 페이지 순으로 자동 분류됩니다. 샘플의 Figma 폴더명은 `test`여서 위 예시에서는 `--project-name Sample`로 표시명만 지정했습니다. 실제 프로젝트는 이 옵션을 생략하면 Figma 폴더명을 사용합니다. Storybook에서 보려면 `--out`을 `examples/` 아래로 지정합니다. Figma 토큰에는 파일 내용과 파일 메타데이터 조회 권한이 필요합니다.

토큰 없이 변환 로직을 확인할 때는 Figma 노드 API 응답 JSON을 입력할 수 있습니다.

```bash
pnpm convert:figma --input test/fixtures/button-node.json --out ./generated
pnpm test
```

현재 지원 범위는 단색 채우기, 모서리 반경, 텍스트 스타일, 프레임 내 자식의 절대 위치와 가로·세로 Auto Layout입니다. 인스턴스 노드의 현재 렌더링 속성과 `componentId`·변경 필드는 읽지만, Variables 별칭, variant, 모든 override 유형의 의미 변환, 이미지와 SVG는 아직 지원하지 않습니다. `test/fixtures/button-node.json`은 두 Figma 버튼을 담은 페이지 노드 API 응답의 검증용 스냅샷입니다.

Auto Layout의 가로·세로 흐름은 CSS flex로 변환할 수 있습니다. `--strict-layout`을 지정하면 자식이 있는 노드에 Auto Layout을 요구하고, 절대 위치 자식과 Variable에 연결되지 않은 0이 아닌 gap·padding을 오류로 처리합니다. 정렬 방향과 시작·중앙·끝 위치는 Figma Auto Layout 속성에서 읽습니다. 이 값은 Variable이 아니라 레이아웃 구조의 속성입니다.

```bash
pnpm convert:figma --url 'https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-5' --out ./generated --strict-layout
```

`--strict-design`은 위 레이아웃 검사에 더해 단색 채우기와 모서리 반경의 Variable 연결도 검사합니다. PR CI는 이 모드로 두 버튼을 검사합니다. Figma 원본 변경을 CI에서 즉시 감지하려면 Figma API 접근용 CI 인증과 스냅샷 갱신 자동화가 추가로 필요합니다.

PR CI는 이름 검사, 테스트, 라이브러리 빌드, 엄격 변환, 미리보기 빌드의 경고·실패를 수집해 GitHub Actions 계정으로 PR 리뷰를 작성합니다. 변경된 파일의 줄에 연결되는 디자인 오류는 인라인 리뷰에도 표시하고, 연결할 줄이 없는 오류는 리뷰 본문에 표시합니다. 같은 커밋과 같은 검사 결과를 재실행해도 리뷰를 중복 작성하지 않습니다. 검사 작업에는 읽기 권한만 주고 리뷰 게시 작업에만 `pull-requests: write`를 부여합니다.

검사 결과는 `validate` 작업에서 JSON으로 만들고, 작업 출력값으로 `review` 작업에 전달합니다. `review`는 [`scripts/post-design-review.mjs`](./scripts/post-design-review.mjs)로 PR 리뷰를 게시합니다. 로컬에서 실행하면 `generated/ci-diagnostics.json`에 저장합니다.

페이지 URL을 입력하면 그 페이지 아래의 컴포넌트를 모두 찾아 변환하고, 페이지별 출력 디렉터리의 `manifest.json`에 각 컴포넌트의 출처와 타입을 기록합니다. 지정한 노드 ID가 사라졌을 때 후보가 하나면 자동으로 찾고, 여러 개면 후보 목록을 보여줍니다. 이때 `--name 'Button/Primary'`로 대상을 지정할 수 있습니다. Figma API의 `type`을 매번 읽으므로 프레임과 컴포넌트의 구분을 별도로 수작업 등록할 필요는 없습니다.

Figma 컴포넌트 이름은 `Button/Primary`처럼 PascalCase 구간으로 작성합니다. `pnpm validate:design`과 PR CI가 이름 형식·ID 중복·React 이름 충돌을 검사합니다. 앱은 배포된 패키지의 정확한 버전을 지정하고, 이름 변경은 새 릴리스에서 적용합니다. 현재 패키지는 `0.0.0` 로컬 실험용이며 아직 배포하지 않았습니다.

## Figma 동기화

Storybook 상단의 **Figma 동기화** 버튼은 GitHub Actions의 [`Figma sync`](./.github/workflows/figma-sync.yml)를 실행합니다. 바뀐 내용이 있으면 이슈와 `main` 대상 PR을 만들고, 없으면 PR을 만들지 않습니다. PR이 열려 있는 동안 다시 실행하면 같은 PR을 갱신합니다. 사람이 그 브랜치에 커밋했다면 덮어쓰지 않고 중단합니다.

- 로컬 Storybook(`pnpm storybook`)에서는 `gh auth login`으로 로그인한 계정이 워크플로를 실행하고, 버튼 옆에 진행 상황·PR 링크·실패 원인을 표시합니다. `gh` 최신 버전과 저장소 쓰기 권한이 필요합니다.
- 정적으로 배포한 Storybook에서는 버튼이 GitHub Actions 페이지를 엽니다. 거기서 **Run workflow**를 누릅니다.
- 자동으로 만든 PR의 CI는 PR 화면에서 **Approve workflows to run**을 눌러야 시작됩니다.

처음 한 번 저장소에 설정합니다.

1. Figma에서 파일 내용(`file_content:read`)과 파일 메타데이터(`file_metadata:read`) 읽기 권한만 가진 개인 액세스 토큰을 만들고, `gh secret set FIGMA_ACCESS_TOKEN --repo sprout-woof/design-system`을 실행해 프롬프트에 입력합니다.
2. 저장소 **Settings → Actions → General → Workflow permissions**에서 **Allow GitHub Actions to create and approve pull requests**를 켭니다.

Figma 토큰은 Figma를 읽는 작업에만 전달하고, 그 작업에는 저장소 쓰기 권한이 없습니다. PR을 만드는 작업에는 Figma 토큰이 없습니다.

동기화 대상은 [`figma-sync.config.json`](./figma-sync.config.json)에 등록합니다. 로컬에서 PR 없이 결과만 보려면 `pnpm sync:figma`를 실행합니다. `src/`의 수동 작성 컴포넌트와 CSS는 대상이 아닙니다.

## Variable 연결 샘플

[Figma `Button/Primary`](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-5)와 [Figma `Button/Secondary`](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=13-2)의 배경·텍스트 색, 간격·패딩, 반경을 `Core` 컬렉션의 Variable에 연결했습니다. [토큰 정의](./design-data/tokens.json)는 각 Variable ID와 값을 기록합니다. 실제 Figma API 응답을 변환한 [React 컴포넌트](./examples/variable-button/ButtonPrimary.tsx), [두 번째 버튼](./examples/variable-button/ButtonSecondary.tsx), [토큰 CSS](./examples/variable-button/tokens.css)를 함께 볼 수 있습니다.

변환기는 노드의 `boundVariables` ID를 토큰 정의와 매칭해 CSS 변수 참조를 생성합니다. Variables API 전체 조회는 Figma 요금제에 따라 제한되므로, 동기화는 레이어에 연결된 Variable ID와 실제 값을 읽어 이미 등록된 토큰의 값만 갱신합니다. 새 Variable은 이름을 알 수 없어 PR 본문에 알리고, 토큰 이름은 `design-data/tokens.json`에 직접 등록합니다.
