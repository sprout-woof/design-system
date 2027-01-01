<!-- Read when: changing Figma extraction, design data format, preview, or synchronization. -->
# Figma 디자인 동기화

Figma에서 토큰·컴포넌트를 추출해 `design-system` 레포의 텍스트 JSON으로 관리한다. 승인된 JSON을 `app`이 MySQL로 가져온다. DB 구조와 화면 동작은 비공개 `app` 저장소에서 관리한다.

## Figma 관리 구조

```mermaid
flowchart TD
  LIB["디자인 시스템"] --> TOK["Variables: 색 · 간격 · 반경 · 문자"]
  TOK --> ALIAS["의미 별칭: text/default, surface/primary"]
  LIB --> SET["Component sets: Button, Card, Input"]
  SET --> PROP["variant · size · state · text · icon"]
  SET --> INST["자식은 원본 인스턴스로 중첩"]
  SET --> SCR["화면에 라이브러리 인스턴스 배치"]
```

색·간격·반경은 변수로 바인딩하고 초기에는 기본 모드 하나를 사용한다. 반복 요소는 컴포넌트로 만들고 속성을 독립적으로 둔다. 자식 컴포넌트는 INSTANCE로 넣어 원본 `componentId`와 오버라이드를 유지한다. 변환 결과도 원본 컴포넌트를 import하고 바뀐 값만 넘긴다. 레이아웃에는 Auto Layout을 우선 쓴다. 연결이 끊긴 레이어 복사본은 별도 노드로 다룬다.

React로 변환할 컴포넌트의 자식 배치는 가로·세로 Auto Layout으로 정의한다. 정렬은 Auto Layout의 방향·주축·교차축 속성을 사용하고, 0이 아닌 gap·padding은 등록된 숫자 Variable에 연결한다. 변환기의 `--strict-layout`은 이를 검사해 절대 위치 자식과 미등록 간격을 거부한다. Figma 편집기 자체의 입력을 막는 규칙이 아니므로 PR 검증에 실제 Figma 노드 JSON을 넣어 검사해야 한다.

### 디자이너용 여백 기준

- 메인 컴포넌트 프레임은 실제 UI와 그 내부 padding을 감싸는 크기로 만든다. 화면에서 컴포넌트 주변에 둘 여백을 만들려고 프레임 바깥쪽에 빈 공간을 포함하지 않는다.
- 컴포넌트 간 거리와 페이지 가장자리 여백은 컴포넌트를 배치하는 상위 Frame의 Auto Layout gap·padding으로 지정한다. Storybook에서도 샘플을 보여주는 캔버스가 같은 역할을 한다.
- 버튼의 클릭 영역, 입력창의 내부 padding, 옵션 행 높이처럼 컴포넌트 자체의 크기를 정하는 공간은 컴포넌트 안에 둔다. 포커스 테두리와 펼쳐지는 목록은 프레임 경계에서 잘리지 않도록 상태별로 확인한다.
- Figma와 Storybook을 시각 비교할 때는 같은 상태·배율·배경·상위 여백으로 맞춘다. 바깥 여백 차이를 컴포넌트 스타일 차이로 판단하지 않는다.

Figma API 필드와 생성된 React/CSS의 현재 대응 기준은 [`docs/figma-react-mapping.md`](../../docs/figma-react-mapping.md)에 기록한다. 대응 값은 `scripts/figma/source/mappings.mjs`에서 관리하고, 지원하지 않는 필드는 문서에 명시한다.

컴포넌트 이름은 `Button/Primary`처럼 PascalCase 구간을 `/`로 구분한다. 각 구간은 영문 대문자로 시작하고 영문·숫자만 쓴다. 생성된 React 이름은 구간을 이어 붙인 `ButtonPrimary`다. 서로 다른 Figma 이름이 같은 React 이름으로 합쳐지면 변환을 중단한다. 원본 노드 ID는 추적용으로 남기고, 공개 API 이름은 릴리스 버전으로 관리한다.

선택 컨트롤은 `Select/Native`, `Select/Dropdown`, `RadioGroup/Default`로 이름을 구분한다. 커스텀 드롭다운은 `Trigger`와 `Options`를 한 세트로 두고, `Options` 안에는 `Option`을 한 개 이상 둔다. 라디오 그룹은 `Legend`와 `RadioOption`을 한 개 이상 두며 각 항목은 `Radio`와 `Label`을 함께 둔다. 필수 짝이 빠진 세트는 변환 오류로 처리한다. 세부 레이어 계약은 [`docs/figma-react-mapping.md`](../../docs/figma-react-mapping.md)를 따른다.

Storybook에 표시하는 샘플 컴포넌트는 실제 Figma 노드에서 생성한다. `TextInput/Default`, `Checkbox/Default`, `Select/Native`, `Details/Default`도 의미 있는 HTML 태그로 변환하며, 원본에 없는 선택지나 문구를 코드에 따로 채우지 않는다. 변환할 수 없는 샘플은 수동 HTML로 대체해 Storybook에 올리지 않는다.

페이지 URL을 조회하면 컴포넌트와 인스턴스 노드를 함께 찾아 각각 변환한다. 지원하는 TSX·CSS 결과가 원본이나 파일에서 먼저 나온 인스턴스와 같은 인스턴스는 페이지와 관계없이 코드·스토리·manifest 항목을 만들지 않는다. 결과가 다르면 원본에 바뀐 값을 props로 넘기고, props로 표현할 수 없을 때만 별도 컴포넌트를 만든다. 원본 ID와 변경 필드는 manifest에 기록하고, 같은 컴포넌트의 Storybook Docs 아래 Original·Instance 스토리로 보여준다. Figma URL 조회에서는 파일 메타데이터의 `folder_name`을 프로젝트 표시명으로, 파일 키를 원본 파일 식별자로 저장한다. 노드가 속한 CANVAS의 ID·이름도 함께 기록하고, 생성 파일은 페이지 이름 폴더로 나눈다. 페이지 이름은 영문 대문자로 시작해 영문·숫자·공백만 쓰고, 폴더에는 공백을 뺀 이름을 쓴다. 공백을 뺀 이름은 파일 안에서 고유해야 한다. 페이지 이름 변경은 생성된 import 경로를 바꾸므로 컴포넌트 이름 변경과 같은 호환성 변경으로 다룬다. Storybook 생성 스토리는 프로젝트 → 페이지 → 컴포넌트 순으로 묶고, 프로젝트·페이지 이름은 Figma의 이름을 그대로 쓴다. 컴포넌트 스토리를 직접 작성하지 않는다. 폴더명은 표시명일 뿐 고유 ID가 아니므로 서로 같은 이름의 Figma 폴더는 구별되지 않을 수 있다.

## 단방향 동기화

```mermaid
flowchart LR
  F["Pages: Figma 동기화"] --> E["토큰 · 컴포넌트 추출"]
  E --> J["design-system JSON 변경 PR"]
  J --> V["React 미리보기 ↔ Figma 이미지 비교"]
  V --> M["검토 · 병합"]
  M --> I["app: UI 데이터 동기화"]
  I --> D["JSON 검증 · MySQL 새 버전 저장 · 활성화"]
```

Figma 원본 JSON이나 생성 JSX를 그대로 저장하지 않고, 공개 레포에 정규화된 토큰·컴포넌트 JSON을 둔다. 토큰에는 DTCG 형식을 우선 평가한다. 컴포넌트 JSON은 `original_id`, 토큰 ID, 자식 ID, 스타일·레이아웃을 담는다. 앱은 원본 ID와 참조를 검사하고 변경된 행에만 새 버전을 만든다. DB에서 수정한 디자인 정의를 레포로 역동기화하지 않는다. 페이지 배치는 자동 추출이 어려우면 앱 관리자 화면에서 수동으로 설정한다.

Storybook의 Figma 동기화 버튼은 GitHub Actions의 `Figma sync` 워크플로를 실행한다. 로컬에서는 개발자의 `gh` 로그인으로 실행하고, 정적 배포본에서는 Actions 페이지로 연결한다. Figma 토큰은 저장소 쓰기 권한이 없는 변환 작업에만 전달하고, Figma·GitHub 비밀값을 정적 파일에 넣지 않는다. 동기화할 Figma 파일은 Storybook의 **프로젝트 추가**로 골라 PR을 거쳐 `figma-sync.config.json`에 등록하고, 토큰은 `design-data/<프로젝트>/tokens.json`에서 프로젝트별로 관리한다. 토큰 값은 레이어에 연결된 파일 키·Variable ID(또는 스타일 ID)와 실제 값으로 갱신하며, 새 Variable은 ID로 이름을 만들어 자동 등록한다. 이름을 직접 정한 토큰의 Variable이 여러 값(모드)을 가지면 중단하고, 자동 등록한 것은 토큰에서 뺀다. Pages는 변경 PR의 JSON을 공통 렌더러로 그려 미리본다. 앱의 UI 데이터 동기화 버튼은 승인된 JSON을 DB에 적용한다. 디자인 데이터만 바뀌면 앱을 다시 빌드하지 않는다. 렌더러 코드가 바뀌면 앱의 패키지 버전을 갱신한다.

SQLite 파일을 공개 레포에 넣을 수 있지만 초기 원본은 텍스트 JSON으로 한다. SQLite가 필요하면 승인된 JSON에서 생성하는 읽기 전용 배포 산출물로 만들고, 원본을 두 곳에서 수정하지 않는다.

## 변환기 평가

```mermaid
flowchart LR
  A["1. 토큰: 이름 · 값 · 별칭"] --> B["2. 기본 컴포넌트: Button"]
  B --> C["3. 중첩 컴포넌트: Card → Button"]
  C -.-> D["나중에: 페이지 전체 변환"]
```

컴포넌트의 스타일·변형·인스턴스 참조·오버라이드를 확인하고 Figma 이미지와 브라우저 결과를 비교한다. 실제 Figma 파일 없이 변환 품질을 수치로 단정하지 않는다. [FigmaToCode](https://github.com/bernaferrari/FigmaToCode)는 평가 후보이며, 출력 구조·시각 품질·라이선스를 확인한다. 전체 토큰 세트와 모드·속성 바인딩 추출은 별도 경로를 평가한다. Figma Variables REST API의 전체 값 조회가 제한되는 요금제에서는 기본 모드 JSON 내보내기 또는 Plugin API 추출을 평가한다.

## 참고

- [Figma 노드 API](https://developers.figma.com/docs/rest-api/file-node-types/) · [변수 API](https://developers.figma.com/docs/rest-api/variables-endpoints/) · [FigmaToCode 알려진 한계](https://github.com/bernaferrari/FigmaToCode/blob/main/KNOWN_GAPS.md)
- [DTCG 토큰 형식](https://www.designtokens.org/faq/) · [SQLite 파일 형식](https://www.sqlite.org/fileformat.html)
- [Storybook 정적 배포](https://storybook.js.org/docs/sharing/publish-storybook) · [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
