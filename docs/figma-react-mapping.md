# Figma → React 대응 기준

변환기는 Figma 노드 API 응답을 읽어 TSX와 CSS를 만든다. 대응 값의 원본은 [`scripts/figma/mappings.mjs`](../scripts/figma/mappings.mjs)이며, 계산이 필요한 속성은 `styles.mjs`와 `tokens.mjs`에서 처리한다. Figma 노드의 좌표·색·문자 데이터는 실행 시 읽고, React 컴포넌트별 값을 상수 파일에 복사해 두지 않는다.

| Figma 입력 | 생성 결과 | 기준 |
| --- | --- | --- |
| `COMPONENT`·`FRAME`·`INSTANCE` | React 함수 1개 | 루트로 선택할 수 있는 노드 타입이다. |
| 이름 `Button/Primary` | `ButtonPrimary` 함수 | `/`로 나눈 PascalCase 구간을 이어 붙인다. |
| 이름이 `Button`으로 시작 | `<button type="button">` | 현재 샘플의 의미 태그 규칙이다. 다른 루트는 `<div>`, 텍스트는 `<span>`이다. |
| `layoutMode: HORIZONTAL`·`VERTICAL` | `display: flex`, `flex-direction: row`·`column` | 자식이 들어가는 방향을 보존한다. |
| `primaryAxisAlignItems` | `justify-content` | 주축의 `MIN`·`CENTER`·`MAX`·간격 분배 값을 대응한다. |
| `counterAxisAlignItems` | `align-items` | 교차축의 `MIN`·`CENTER`·`MAX`·`BASELINE`을 대응한다. |
| `itemSpacing`, `padding*` | `gap`, `padding-*` | 바인딩된 Variable ID가 토큰에 있으면 CSS `var(...)`를 사용한다. 없으면 Figma 숫자를 px로 쓴다. |
| `boundVariables`의 채우기 색 ID | CSS `var(--sprout-...)` | `design-data/tokens.json`의 `$extensions.figma.variableId`와 일치해야 한다. |
| 단색 `fills` | `color` 또는 `background-color` | 텍스트는 `color`, 다른 노드는 `background-color`다. 매칭되는 Variable이 없으면 단색 RGB 값을 쓴다. |
| `cornerRadius`, `boundVariables.rectangleCornerRadii` | `border-radius` | 네 모서리가 같은 등록된 Variable에 연결되면 CSS `var(...)`를 사용하고, 그 외에는 숫자를 px로 쓴다. |
| `style.fontFamily`·`fontSize`·`fontWeight`·`lineHeightPx` | 대응 CSS 글꼴 속성 | 값이 있는 텍스트 노드에만 출력한다. |
| `absoluteBoundingBox` | `width`·`height`; 기존 절대 배치의 `left`·`top` | Figma의 절대 좌표에서 부모와의 차이를 계산한다. Auto Layout의 자식은 좌표를 쓰지 않는다. |

`--strict-layout`은 자식이 있는 노드에 가로·세로 Auto Layout을 요구하고, 절대 배치 자식과 Variable에 연결되지 않은 0이 아닌 간격·패딩을 보고한다. 일반 변환은 기존 절대 배치 샘플을 비교하기 위해 계속 허용한다.

`--strict-design`은 이 레이아웃 검사와 함께 단색 채우기 및 0이 아닌 모서리 반경이 등록된 Figma Variable에 연결됐는지 검사한다. 값만 토큰과 같아도 Variable 연결이 없으면 오류로 보고한다.

현재 `GRID`, Auto Layout 줄바꿈, 이미지·SVG, variant, 인스턴스 오버라이드, Variable 별칭·모드 추출은 대응하지 않는다. 이 값들을 사용한 디자인은 생성물만 보고 완전한 변환으로 간주하면 안 된다. [Figma 노드 API 필드 정의](https://developers.figma.com/docs/rest-api/file-node-types/)를 기준으로 지원 범위를 확장한다.
