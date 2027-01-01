# design-system

Figma 디자인 토큰·컴포넌트 정의와 React 컴포넌트를 관리합니다. 첫 시험 컴포넌트는 [Figma Button/Primary](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-5)입니다.

```bash
pnpm install
pnpm build
pnpm preview
```

## Storybook

배포된 Storybook: https://sprout-woof.github.io/design-system/

`main`에 병합하면 [`Deploy Storybook`](./.github/workflows/deploy-storybook.yml)이 자동으로 갱신하며, 누구나 볼 수 있습니다. Figma 토큰이나 GitHub 로그인을 쓰는 동기화 진행 표시와 프로젝트 목록 선택은 로컬 Storybook에서만 됩니다.

```bash
pnpm storybook
pnpm test:storybook
pnpm storybook:build
```

검색창 오른쪽 필터에서 `프로젝트: 이름`을 고르면 그 프로젝트만 볼 수 있습니다. 새 프로젝트는 자동으로 추가됩니다.

### 디자인 토큰

프로젝트마다 `디자인 토큰`에서 색상, 글꼴, 간격과 반경을 볼 수 있습니다. 값은 `design-data/<프로젝트>/tokens.json`에서 읽고, 페이지(`examples/tokens/<프로젝트>.stories.tsx`)는 Figma 동기화가 만들므로 직접 고치지 않습니다. Pretendard는 웹 글꼴로 불러오고, 다른 글꼴은 보는 컴퓨터에 없으면 기본 글꼴로 보입니다.

### React 컴포넌트 추가

Figma에 그리지 않은 컴포넌트는 [shadcn/ui](https://ui.shadcn.com)에서 가져와 각 프로젝트의 `React` 폴더에 둡니다. Storybook 사이드바에서 프로젝트 안의 `React` 오른쪽 설정(톱니바퀴) 버튼을 누릅니다. 이름을 누르면 shadcn/ui 사이트의 예제를 미리 볼 수 있고, `추가`를 누르면 그 프로젝트에만 추가합니다. 코드와 예제는 모든 프로젝트가 함께 쓰도록 `examples/react/`에 한 벌만 복사하고, 필요한 npm 패키지를 설치합니다. 터미널에서도 할 수 있습니다.

```bash
pnpm react:add 풀멍                 # 전체 목록
pnpm react:add 풀멍 accordion tabs  # 풀멍에 추가
```

프로젝트별 목록은 `examples/react/library.json`의 `projects`에 있습니다. 새 프로젝트는 `defaults`의 기본 컴포넌트 5개(Alert, Calendar, Dialog, Sonner, Tooltip)로 시작하고, 나머지는 프로젝트마다 필요한 것만 추가합니다. 이미 있는 파일은 덮어쓰지 않습니다. 코드는 [패키지에서도 쓸 수 있습니다](#react-컴포넌트-사용).

각 프로젝트의 `React` 폴더(예: `test/React/Dialog/Original`)에는 그 프로젝트가 바꾼 모습으로 보여 주며, 한 프로젝트에서 바꿔도 다른 프로젝트에는 영향이 없습니다. 사이드바에서 그 컴포넌트 오른쪽 수정(연필) 버튼을 누르고, 미리보기에서 제목이나 버튼 같은 부분을 누르면 오른쪽에서 글자색·배경색·테두리색·글꼴·크기·굵기를 바꿀 수 있습니다. 아무것도 누르지 않으면 프로젝트 전체의 색과 글꼴을 바꿉니다. 바꾼 값만 저장합니다. 프로젝트 전체는 `examples/react/projects/<프로젝트>/theme.json`, 컴포넌트는 그 안의 `<컴포넌트>/overrides.json`입니다.

- 디자인 토큰을 고르면 `{color.primary}`처럼 연결해 저장하므로, Figma 동기화로 토큰 색이 바뀌면 함께 바뀝니다. 토큰이 없어지면 원본 색으로 돌아갑니다.
- 직접 고른 색은 `#rrggbb`로 저장하며 Figma와 관계없이 유지됩니다.
- 부분은 `dialog-title`, `button:outline`처럼 shadcn/ui의 `data-slot`과 종류로 구분합니다. 그 프로젝트의 그 컴포넌트에서 같은 부분은 모두 함께 바뀝니다.
- Dialog와 토스트처럼 버튼을 눌러야 나오는 컴포넌트는 스토리를 열면 펼쳐진 채로 나옵니다. Dialog는 닫기나 바깥을 누르면 닫히고 버튼을 누르면 다시 열립니다. Docs에서는 서로 겹치므로 버튼을 눌러야 나옵니다.
- 수정 패널의 `인스턴스 추가`로 `Original` 옆에 이름 붙은 인스턴스를 만듭니다. `Original`과 다른 값만 `<컴포넌트>/instances/<번호>.json`에 저장하므로, 나머지는 `Original`을 바꾸면 함께 바뀝니다.
- 글꼴은 이름만 저장합니다. 보는 컴퓨터에 없는 글꼴은 기본 글꼴로 보입니다.

배포된 Storybook에서도 같은 방법으로 고칩니다. 바꾼 내용은 그 브라우저에만 남아 있다가, `GitHub에 저장`을 누르면 내용이 채워진 GitHub 이슈 화면이 열립니다. 제출하면 [`React changes`](./.github/workflows/react-changes.yml)가 PR을 만들고 검사를 시작하며, 병합하면 사이트에 반영됩니다. 사이트에는 토큰이 없고, 저장소 쓰기 권한이 있는 사람의 이슈만 처리합니다. 컴포넌트 추가도 같습니다. 추가 창에서 여러 개를 `선택`하고 `GitHub에서 추가`를 누르면 이슈 하나로 보냅니다.

로컬 Storybook의 `공개 저장소에 PR 올리기`는 `examples/react`와 필요한 패키지 변경만 PR로 만들고, 지금 브랜치와 작업 파일은 그대로 둡니다. 로컬 `gh` 로그인을 사용합니다. `main`에서 작업하다 올렸다면 병합 후 아래처럼 받습니다.

```bash
git add examples/react package.json pnpm-lock.yaml
git pull --ff-only
```

### Figma 컴포넌트

나머지 컴포넌트 스토리는 모두 Figma에서 자동 생성하며, 사이드바는 Figma 이름 그대로 `프로젝트 → 페이지 → 컴포넌트` 순입니다(예: `test/Sample/Button/Primary`). 직접 작성한 컴포넌트 스토리는 두지 않습니다. Docs에는 Figma 원본 링크, Original·Instance 미리보기, 레이어 구조와 바꿀 수 있는 글자를 표시하고, 코드에서 쓰는 법은 접힌 `개발자용`에 둡니다. 만드는 방법은 Storybook의 `Guides`에 단계별로 적었습니다. Original에 마우스를 올리면 컴포넌트 경계가 점선으로 표시됩니다. 하단 Testing 위젯에서 각 스토리의 렌더링과 지원하는 상호작용을 검사합니다. `pnpm test:storybook`은 Chromium을 사용하므로 처음 실행할 때 `pnpm exec playwright install chromium`으로 브라우저를 설치합니다. PR CI에서도 같은 검사를 실행합니다.

[Button/Primary 스토리](./examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/ButtonPrimary.stories.tsx)에서 원본과 인스턴스를 비교할 수 있습니다. `Instance 29-17`은 원본 `ButtonPrimary`에 인스턴스에서 바꾼 색을 `style`로 넘겨 렌더링합니다. 변환 결과가 원본이나 앞선 인스턴스와 같은 인스턴스는 어느 페이지에 있든 코드와 스토리를 만들지 않습니다. [manifest](./examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/manifest.json)에 원본 컴포넌트 ID와 변경 필드를 기록합니다. 컴포넌트 이름과 HTML 의미의 대응은 [변환 매핑 문서](./docs/figma-react-mapping.md#컴포넌트-이름과-html-의미)를 참고하세요.

## 패키지에서 사용

생성된 원본 컴포넌트는 모두 `@sprout-woof/design-system/<프로젝트>/<페이지>`로 내보냅니다. CSS는 한 번만 가져옵니다.

```tsx
import { ButtonPrimary, RadioGroupDefault } from '@sprout-woof/design-system/test/Sample';
import '@sprout-woof/design-system/styles.css';

<ButtonPrimary style={{ borderRadius: 4 }} onClick={() => console.log('clicked')}>저장</ButtonPrimary>
<RadioGroupDefault label="결제 방법" options={['카드', '계좌이체']} onValueChange={(value) => console.log(value)} />
```

저장해 둔 ID로 컴포넌트를 찾아 그릴 때는 전체 목록인 `catalog`를 사용합니다. 항목마다 Figma ID, 이름, 컴포넌트, 받을 수 있는 글자와 기본값(`props`), 이벤트 이름(`events`), 인스턴스별로 바뀐 값(`instances`)이 있습니다.

```tsx
import { catalog } from '@sprout-woof/design-system/catalog';

const saved = { id: 'o87CApWHofYXTisObUnH6X/2:5', props: { children: '저장', style: { borderRadius: 4 } } };
const entry = catalog.find(({ id }) => id === saved.id);
const Component = entry?.component;

{Component && <Component {...saved.props} />}
```

### React 컴포넌트 사용

shadcn/ui 컴포넌트는 `@sprout-woof/design-system/react/<이름>`으로 내보냅니다. `reactCatalog`에는 프로젝트별 원본과 인스턴스가 바뀐 값(`overrides`)과 함께 있습니다. 인스턴스의 값에는 `Original`에서 바꾼 값도 합쳐져 있으므로, 컴포넌트 이름과 `overrides`만 저장하면 됩니다. `DesignScope`로 감싸면 그 모습이 적용되고, 화면 위에 뜨는 Dialog·Tooltip·토스트에도 적용됩니다.

```tsx
import { DesignScope, reactCatalog } from '@sprout-woof/design-system/react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@sprout-woof/design-system/react/dialog';
import '@sprout-woof/design-system/react/styles.css';

const { project, component, overrides } = reactCatalog.find((item) => item.component === 'dialog' && item.name === '삭제 확인');

<DesignScope project={project} overrides={overrides}>
  <Dialog>
    <DialogTrigger>삭제</DialogTrigger>
    <DialogContent><DialogTitle>삭제할까요?</DialogTitle></DialogContent>
  </Dialog>
</DesignScope>
```

- `overrides`는 `{ 'dialog-title': { text: '{color.primary}', size: '20px' } }` 모양이며, 쓸 수 없는 값은 무시합니다.
- 전체 색과 글꼴, 디자인 토큰은 `project`에서 가져옵니다.
- `react/styles.css`에는 Tailwind의 기본 스타일 초기화가 들어 있어, 가져온 화면의 제목·버튼 같은 기본 모양도 초기화됩니다.

### 그 밖에

값을 넘기지 않으면 Figma의 글자와 모양이 그대로 나옵니다. 받을 수 있는 값은 [변환 매핑 문서](./docs/figma-react-mapping.md#컴포넌트가-받는-값)에 정리했습니다. 패키지는 아직 배포하지 않으므로 `pnpm build`로 만든 결과를 `pnpm pack`으로 묶어 확인합니다.

`pnpm preview`는 [변환 스크립트](#figma--react-변환-스크립트)로 `generated/`에 만든 버튼을 렌더링합니다. 패키지와 CSS는 Vite 8의 library mode로 빌드하고 TypeScript 선언 파일은 `tsc`로 생성합니다.

## Figma → React 변환 스크립트

Figma 개인 액세스 토큰을 설정한 뒤 컴포넌트 노드 URL을 입력하면 TSX와 CSS를 생성합니다.

Figma 속성과 React/CSS의 대응 기준은 [변환 매핑 문서](./docs/figma-react-mapping.md)에 정리했습니다. 실제 매핑 상수는 [`scripts/figma/source/mappings.mjs`](./scripts/figma/source/mappings.mjs)에 있습니다. 코드는 역할별로 나눕니다.

| 위치 | 역할 |
| --- | --- |
| `scripts/figma/*.mjs` | 명령: 변환(`convert`), 동기화(`sync`), 동기화 PR 게시(`publish-sync`), 테스트 예제(`examples`) |
| `scripts/figma/source/` | Figma 읽기: API, 노드, 토큰, 이름, 매핑 상수 |
| `scripts/figma/components/` | 컴포넌트별 규칙. `controls/`는 입력 요소, `behaviors/`는 이름으로 동작하는 컴포넌트 |
| `scripts/figma/render/` | TSX·CSS 생성, 인스턴스 비교, 안쪽 인스턴스의 원본 연결 |
| `scripts/figma/checks/` | 토큰·레이아웃·지원 범위 검사 |
| `scripts/figma/output/` | 파일·스토리·목록 쓰기 |
| `scripts/react-library/` | shadcn/ui 컴포넌트 추가 |
| `scripts/ci/` | PR 검사와 리뷰 |

지원할 컴포넌트를 늘릴 때는 `components/`에 파일 하나를 만들고 같은 폴더의 `index.mjs` 목록에 등록합니다. 코드, 이벤트, 스토리 검사, Storybook 설명(`docs`)을 그 파일에 함께 둡니다.

macOS에서는 Keychain에 토큰을 저장할 수 있습니다. 터미널에서 `security add-generic-password -a "$USER" -s sprout-figma-token -U -w`를 실행하고, 프롬프트가 나타나면 토큰을 입력합니다. 스크립트는 환경변수가 없을 때 Keychain에서 읽습니다. `-w` 뒤에 토큰을 명령 인자로 쓰지 않습니다.

```bash
export FIGMA_ACCESS_TOKEN=...
pnpm convert:figma --url 'https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test' --out ./examples/figma
```

노드 ID가 없는 파일 URL은 파일 전체를 변환합니다. `node-id`나 `--name 'Button/Primary'`를 지정하면 일부만 변환합니다. 프로젝트·파일·페이지 이름은 Figma에서 읽으며 따로 지정하지 않습니다. 결과는 `--out/<프로젝트>/<파일 키>/<페이지>/`에 저장하고 페이지별 manifest에 출처를 기록합니다. 디자인 토큰은 `design-data/<프로젝트>/tokens.json`에서 읽습니다. Figma에서 프로젝트나 페이지 이름을 바꾸면 파일 전체를 변환할 때 폴더와 Storybook 분류도 바뀝니다. Figma 토큰에는 파일 내용과 파일 메타데이터 조회 권한이 필요합니다.

로컬에서 읽은 Figma 파일은 `generated/figma-files/`에 저장하고, Figma에서 수정되기 전까지 다시 씁니다. Figma가 파일 읽기 횟수를 제한하기 때문입니다. 이 폴더는 Git에 올라가지 않으며, 지우면 다음에 새로 읽습니다. GitHub Actions는 항상 새로 읽습니다.

토큰 없이 변환 로직을 확인할 때는 Figma 노드 API 응답 JSON을 입력할 수 있습니다.

```bash
pnpm convert:figma --input test/fixtures/button-node.json --tokens test/fixtures/tokens.json --out ./generated
pnpm test
```

현재 지원 범위는 단색 채우기, 테두리, 그림자, 투명도, 모서리 반경, 텍스트 스타일, 프레임 내 자식의 절대 위치와 가로·세로 Auto Layout입니다. 스낵바·배너·대화상자·툴팁·달력은 [이름으로 동작](./docs/figma-react-mapping.md#이름으로-동작하는-컴포넌트)을 정합니다. 인스턴스 노드의 현재 렌더링 속성과 `componentId`·변경 필드는 읽지만, Variables 별칭, variant([버튼 상태는 인스턴스로](./docs/figma-react-mapping.md#상태-인스턴스)), 모든 override 유형의 의미 변환, 이미지와 SVG는 아직 지원하지 않습니다. `test/fixtures/button-node.json`은 두 Figma 버튼을 담은 페이지 노드 API 응답이고 `test/fixtures/tokens.json`은 그때의 토큰입니다. 둘 다 검증용 스냅샷이라 동기화로 바뀌지 않습니다.

Auto Layout의 가로·세로 흐름은 CSS flex로 변환할 수 있습니다. `--strict-layout`을 지정하면 자식이 있는 노드에 Auto Layout을 요구하고, 절대 위치 자식과 Variable에 연결되지 않은 0이 아닌 gap·padding을 오류로 처리합니다. 정렬 방향과 시작·중앙·끝 위치는 Figma Auto Layout 속성에서 읽습니다. 이 값은 Variable이 아니라 레이아웃 구조의 속성입니다.

```bash
pnpm convert:figma --url 'https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-5' --out ./generated --strict-layout
```

`--strict-design`은 위 레이아웃 검사에 더해 단색 채우기와 모서리 반경의 Variable 연결도 검사합니다. PR CI는 이 모드로 두 버튼을 검사합니다. Figma 원본 변경을 CI에서 즉시 감지하려면 Figma API 접근용 CI 인증과 스냅샷 갱신 자동화가 추가로 필요합니다.

PR CI는 이름 검사, 테스트, 라이브러리 빌드, 엄격 변환, 미리보기 빌드의 경고·실패를 수집해 GitHub Actions 계정으로 PR 리뷰를 작성합니다. 변경된 파일의 줄에 연결되는 디자인 오류는 인라인 리뷰에도 표시하고, 연결할 줄이 없는 오류는 리뷰 본문에 표시합니다. 같은 커밋과 같은 검사 결과를 재실행해도 리뷰를 중복 작성하지 않습니다. 검사 작업에는 읽기 권한만 주고 리뷰 게시 작업에만 `pull-requests: write`를 부여합니다.

검사 결과는 `validate` 작업에서 JSON으로 만들고, 작업 출력값으로 `review` 작업에 전달합니다. `review`는 [`scripts/ci/post-review.mjs`](./scripts/ci/post-review.mjs)로 PR 리뷰를 게시합니다. 로컬에서 실행하면 `generated/ci-diagnostics.json`에 저장합니다.

페이지 URL을 입력하면 그 페이지 아래의 컴포넌트를 모두 찾아 변환하고, 페이지별 출력 디렉터리의 `manifest.json`에 각 컴포넌트의 출처와 타입을 기록합니다. 지정한 노드 ID가 사라졌을 때 후보가 하나면 자동으로 찾고, 여러 개면 후보 목록을 보여줍니다. 이때 `--name 'Button/Primary'`로 대상을 지정할 수 있습니다. Figma API의 `type`을 매번 읽으므로 프레임과 컴포넌트의 구분을 별도로 수작업 등록할 필요는 없습니다.

Figma 컴포넌트 이름은 `Button/Primary`처럼 PascalCase 구간으로 작성합니다. `pnpm validate:design`과 PR CI가 이름 형식·ID 중복·React 이름 충돌을 검사합니다. 앱은 배포된 패키지의 정확한 버전을 지정하고, 이름 변경은 새 릴리스에서 적용합니다. 현재 패키지는 `0.0.0` 로컬 실험용이며 아직 배포하지 않았습니다.

## Figma 동기화

Storybook 상단의 **Figma 동기화** 버튼은 GitHub Actions의 [`Figma sync`](./.github/workflows/figma-sync.yml)를 실행합니다. 바뀐 내용이 있으면 이슈와 `main` 대상 PR을 만들고, 없으면 PR을 만들지 않습니다. PR이 열려 있는 동안 다시 실행하면 같은 PR을 갱신합니다. 사람이 그 브랜치에 커밋했다면 덮어쓰지 않고 중단합니다.

- 로컬 Storybook(`pnpm storybook`)에서는 `gh auth login`으로 로그인한 계정이 워크플로를 실행하고, 버튼 옆에 진행 상황·PR 링크·실패 원인을 표시합니다. `gh` 최신 버전과 저장소 쓰기 권한이 필요합니다.
- 정적으로 배포한 Storybook에서는 버튼이 GitHub Actions 페이지를 엽니다. 거기서 **Run workflow**를 누릅니다.
- 자동으로 만든 PR의 CI는 PR 화면에서 **Approve workflows to run**을 눌러야 시작됩니다.

처음 한 번 저장소에 설정합니다.

1. Figma에서 파일 내용(`file_content:read`)과 파일 메타데이터(`file_metadata:read`) 읽기 권한, 그리고 프로젝트 목록을 보려면 폴더(`folders:read`) 읽기 권한만 가진 개인 액세스 토큰을 만들고, `gh secret set FIGMA_ACCESS_TOKEN --repo sprout-woof/design-system`을 실행해 프롬프트에 입력합니다.
2. 저장소 **Settings → Actions → General → Workflow permissions**에서 **Allow GitHub Actions to create and approve pull requests**를 켭니다.

Figma 토큰은 Figma를 읽는 작업에만 전달하고, 그 작업에는 저장소 쓰기 권한이 없습니다. PR을 만드는 작업에는 Figma 토큰이 없습니다.

[`figma-sync.config.json`](./figma-sync.config.json)의 `files`에 적은 Figma 파일마다 모든 페이지와 컴포넌트를 동기화하고, 변경을 PR 하나로 올립니다. 새 컴포넌트는 추가되고 Figma에서 지운 컴포넌트는 제거됩니다. 변환할 수 없는 컴포넌트는 건너뛰어 이전 결과를 유지하고 나머지를 동기화합니다. PR 본문에 건너뛴 컴포넌트, 삭제·이름 변경처럼 앱에 영향을 주는 변경, Figma와 다르게 나오는 부분을 적습니다. `strict`에 적은 컴포넌트는 색·간격·반경이 등록된 Variable에 연결되지 않으면 중단합니다. 로컬에서 PR 없이 결과만 보려면 `pnpm sync:figma`를 실행합니다.

### 프로젝트 추가

1. 로컬 Storybook 상단의 **프로젝트 추가**를 누르고 Figma 팀 주소를 넣습니다. 토큰으로 볼 수 있는 프로젝트와 파일이 나옵니다. 팀 주소는 Figma에서 팀 페이지를 열면 볼 수 있고(`…/team/숫자…`), 다음부터 다시 쓰도록 브라우저에만 저장합니다. 디자인 파일 주소를 바로 넣어도 됩니다.
2. 파일을 골라 추가 PR을 만들고 병합합니다. PR에는 `figma-sync.config.json` 등록과 그 파일의 변환 결과만 들어갑니다. 이후에는 **Figma 동기화**가 이 파일도 갱신합니다.
3. 컴포넌트에 연결한 Variable은 동기화할 때 토큰으로 자동 등록됩니다. 파일 조회 API에는 Variable의 이름이 없으므로 ID로 이름을 만들고(`VariableID:16:3` → `variable.16-3`), 처음 쓰인 곳을 `$description`에 적습니다. Figma에서 값이나 이름을 바꿔도 ID는 그대로라 토큰 이름도 그대로입니다. 지우고 새로 만들면 새 토큰이 됩니다.

   ```json
   {
     "variable": {
       "16-3": { "$type": "color", "$value": "#1F2937", "$description": "TextInput/Default의 Label 글자색", "$extensions": { "figma": { "fileKey": "새_파일_키", "variableId": "VariableID:16:3" } } }
     }
   }
   ```

   이름을 직접 정하려면 이 줄을 `"color": { "text": … }`처럼 원하는 이름으로 옮깁니다. CSS 변수 이름도 바뀝니다. 값이 여러 개인 Variable(모드)과 라이브러리의 Variable은 등록하지 않고 값을 그대로 넣습니다. 자동 등록한 Variable이 나중에 값을 여러 개 가지면 토큰에서 빼고 PR 본문에 알립니다. 이름을 직접 정한 토큰이면 동기화를 중단합니다.

색상·텍스트 스타일은 직접 적지 않아도 동기화할 때 토큰으로 등록됩니다. 이름은 `Primary/500` → `primary-500`처럼 스타일 이름에서 만들고, 한 번 등록한 이름은 Figma에서 스타일 이름을 바꿔도 유지합니다. 레이어에 쓰인 스타일만 읽으므로 견본을 하나씩 만들어 두고, 외부 라이브러리의 스타일은 읽지 않습니다. 예시는 [풀멍 토큰](./design-data/풀멍/tokens.json)에 있습니다.

컴포넌트가 없는 파일은 토큰만 갱신하고, 컴포넌트를 만들면 다음 동기화부터 함께 변환합니다. 일반 프레임으로 만든 견본과 외부 라이브러리 컴포넌트의 인스턴스는 변환하지 않습니다. 파일은 Figma 프로젝트 안에 있어야 하고, 토큰을 만든 계정이 그 프로젝트를 볼 수 있어야 합니다.

`design-system`은 공개 저장소이므로 추가한 프로젝트의 이름과 디자인을 누구나 볼 수 있습니다. 목록은 로컬 Storybook 서버가 `FIGMA_ACCESS_TOKEN`이나 Keychain의 토큰으로 읽고, 토큰을 브라우저로 보내지 않습니다. 정적으로 배포한 Storybook에서는 GitHub Actions의 **Run workflow**에 파일 키를 넣어 추가합니다. 여러 프로젝트를 추가할 때는 앞의 추가 PR을 병합한 뒤 다음 프로젝트를 추가해야 충돌하지 않습니다.

토큰과 CSS 이름은 프로젝트마다 따로 관리하므로 이름이나 Variable ID가 같아도 섞이지 않습니다. 같은 프로젝트의 파일들은 토큰 파일을 함께 씁니다. `files`에서 파일을 빼도 이미 생성된 폴더는 지우지 않으므로 필요 없으면 직접 삭제합니다.

## Variable 연결 샘플

[Figma `Button/Primary`](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-5)와 [Figma `Button/Outline`](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=13-2)의 배경·텍스트 색, 좌우 패딩, 반경을 `Core` 컬렉션의 Variable에 연결했습니다. [토큰 정의](./design-data/test/tokens.json)는 각 Variable ID와 값을 기록합니다. 실제 Figma API 응답을 변환한 [Primary](./examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/ButtonPrimary.tsx), [Outline](./examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/ButtonOutline.tsx), [토큰 CSS](./examples/figma/test/tokens.css)를 함께 볼 수 있습니다.

변환기는 노드의 `boundVariables` ID와 스타일 ID를 토큰 정의와 매칭해 CSS 변수 참조를 생성합니다. 이름까지 주는 Variables API는 Figma Enterprise에서만 쓸 수 있으므로, 동기화는 레이어에 연결된 Variable ID와 실제 값을 읽어 토큰을 갱신하고 새 Variable은 ID로 등록합니다.
