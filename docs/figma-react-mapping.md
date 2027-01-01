# Figma → React 대응 기준

변환기는 Figma 노드 API 응답을 읽어 TSX와 CSS를 만든다. 대응 값의 원본은 [`scripts/figma/source/mappings.mjs`](../scripts/figma/source/mappings.mjs)이며, 계산이 필요한 속성은 `styles.mjs`와 `tokens.mjs`에서 처리한다. Figma 노드의 좌표·색·문자 데이터는 실행 시 읽고, React 컴포넌트별 값을 상수 파일에 복사해 두지 않는다.

| Figma 입력 | 생성 결과 | 기준 |
| --- | --- | --- |
| `COMPONENT`·`FRAME`·`INSTANCE` | React 함수 1개 | 루트로 선택할 수 있는 노드 타입이다. |
| 이름 `Button/Primary` | `ButtonPrimary` 함수 | `/`로 나눈 PascalCase 구간을 이어 붙인다. |
| 이름이 `Button`으로 시작 | `<button type="button">` | 아래의 세트 규칙과 일치하지 않는 다른 루트는 `<div>`, 텍스트는 `<span>`이다. |
| `TextInput/Default` | `<label>` + `<input type="text">` | `Label`과 `Field/Placeholder` 텍스트와 모양을 읽는다. |
| `Checkbox/Default` | `<label>` + `<input type="checkbox">` | `Box`와 `Label` 레이어를 요구한다. |
| `Select/Native` | `<label>` + `<select>/<option>` | `Label`, `Field/Placeholder`, 숨김 `Options/Option` 텍스트를 읽는다. 옵션이 없으면 변환 오류다. |
| `Details/Default` | `<details>/<summary>` | `Summary`와 `Content` 텍스트를 읽는다. |
| `Select/Dropdown` | 선택 전용 combobox + listbox | `Trigger`와 `Options`를 정확히 한 개씩 둔다. `Trigger`에는 `SelectedValue`와 `Chevron`, `Options`에는 한 개 이상의 `Option/Label`을 둔다. |
| `RadioGroup/Default` | `<fieldset>` + 라디오 입력 | `Legend`와 한 개 이상의 `RadioOption`을 둔다. 각 항목에는 `Radio`와 `Label`을 정확히 한 개씩 둔다. |
| `Snackbar/…`·`Banner/…`·`Dialog/…`·`Tooltip/…`·`Calendar/…` | 모양은 Figma, 동작은 이름으로 결정 | [이름으로 동작하는 컴포넌트](#이름으로-동작하는-컴포넌트)를 따른다. |
| 숨긴 레이어(`visible: false`) | 만들지 않음 | Boolean Variable로 다시 켤 수 있는 레이어와 `Select/Native`의 `Options`는 읽는다. 숨긴 컴포넌트도 만들지 않는다. |
| `interactions: ON_CLICK → SET_VARIABLE(BOOLEAN)` + 대상의 `boundVariables.visible` | React 클릭 이벤트와 표시 상태, Storybook 클릭 검사 | 클릭 동작과 표시 대상이 같은 컴포넌트 트리 안에 있어야 한다. 여러 버튼이 같은 변수를 설정할 수 있다. |
| `layoutMode: HORIZONTAL`·`VERTICAL` | `display: flex`, `flex-direction: row`·`column` | 자식이 들어가는 방향을 보존한다. |
| `primaryAxisAlignItems` | `justify-content` | 주축의 `MIN`·`CENTER`·`MAX`·간격 분배 값을 대응한다. |
| `counterAxisAlignItems` | `align-items` | 교차축의 `MIN`·`CENTER`·`MAX`·`BASELINE`을 대응한다. |
| `itemSpacing`, `padding*` | `gap`, `padding-*` | 바인딩된 Variable ID가 토큰에 있으면 CSS `var(...)`를 사용한다. 없으면 Figma 숫자를 px로 쓴다. |
| `boundVariables`의 채우기 색 ID | CSS `var(--<프로젝트>__...)` | `design-data/<프로젝트>/tokens.json`의 `$extensions.figma.fileKey`·`variableId`와 일치해야 한다. |
| `styles`의 색상 스타일 ID | CSS `var(--<프로젝트>__color-...)` | 같은 토큰 파일의 `$extensions.figma.styleId`와 일치해야 한다. 단색 하나로 된 스타일만 읽고, 등록된 Variable도 연결돼 있으면 Variable을 쓴다. |
| `styles`의 텍스트 스타일 ID | `font: var(--<프로젝트>__typography-...)` | 글꼴·크기·굵기·줄 간격을 토큰으로 쓴다. 자간은 레이어의 값을 그대로 쓴다. |
| 단색 `fills` | `color` 또는 `background-color` | 텍스트는 `color`, 다른 노드는 `background-color`다. 매칭되는 Variable이나 스타일이 없으면 단색 RGB 값을 쓴다. |
| `cornerRadius`, `rectangleCornerRadii` | `border-radius` | 모서리마다 등록된 Variable이 있으면 CSS `var(...)`를 쓰고, 없으면 숫자를 px로 쓴다. |
| `strokes`, `individualStrokeWeights` | `border-*` 또는 `box-shadow` | 테두리가 레이아웃 자리를 차지하면 `border`, 아니면 크기가 변하지 않도록 `box-shadow`로 그린다. |
| 그림자 `effects`, `opacity` | `box-shadow`(글자는 `text-shadow`), `opacity` | 보이는 그림자만 옮긴다. |
| `layoutSizing*: HUG`·`FILL` | `width: fit-content`, `flex: 1 1 0`·`align-self: stretch` | 내용이나 부모에 맞춰 크기가 바뀐다. |
| `style.fontFamily`·`fontSize`·`fontWeight`·`lineHeightPx`·`letterSpacing`·정렬·대소문자·밑줄 | 대응 CSS 글꼴 속성 | 값이 있는 텍스트 노드에만 출력한다. |
| `absoluteBoundingBox` | `width`·`height`; 기존 절대 배치의 `left`·`top` | Figma의 절대 좌표에서 부모와의 차이를 계산한다. Auto Layout의 자식은 좌표를 쓰지 않는다. |

`--strict-layout`은 자식이 있는 노드에 가로·세로 Auto Layout을 요구하고, 절대 배치 자식과 Variable에 연결되지 않은 0이 아닌 간격·패딩을 보고한다. 일반 변환은 기존 절대 배치 샘플을 비교하기 위해 계속 허용한다.

`--strict-design`은 이 레이아웃 검사와 함께 단색 채우기 및 0이 아닌 모서리 반경이 등록된 Figma Variable이나 색상 스타일(반경은 Variable만)에 연결됐는지 검사한다. 값만 토큰과 같아도 연결이 없으면 오류로 보고한다.

현재 `GRID`, 이미지·그라데이션·SVG, variant(버튼 상태는 [상태 인스턴스](#상태-인스턴스)로 만든다), Variable 별칭·모드 추출은 대응하지 않는다. 프로토타입은 한 노드의 `ON_CLICK`과 Boolean `SET_VARIABLE`로 같은 컴포넌트 안의 레이어 표시 여부를 바꾸는 경우만 변환한다. 그 외 트리거·액션, 표시 대상이 없는 변수 변경, 표시 여부 변수에 묶인 클릭 노드, 중첩 인터랙티브 컨트롤, 중첩된 표시 여부 변수 연결은 변환 오류로 처리한다. 변환 오류가 난 컴포넌트는 동기화에서 건너뛰고 이전 결과를 유지하며, 그리지 못한 속성과 함께 PR 본문에 적는다. 인스턴스는 Figma가 반환한 현재 노드의 지원 속성을 원본과 비교하며, 모든 override 유형의 의미 변환을 보장하지 않는다. 이 값들을 사용한 디자인은 생성물만 보고 완전한 변환으로 간주하면 안 된다. [Figma 노드 API 필드 정의](https://developers.figma.com/docs/rest-api/file-node-types/)를 기준으로 지원 범위를 확장한다.

## 상태 인스턴스

버튼의 상태는 메인 컴포넌트의 인스턴스로 만들고, 레이어 이름을 상태로 짓는다(`scripts/figma/source/states.mjs`).

| 인스턴스 이름 | 생성 결과 |
| --- | --- |
| `Hover` | `:hover`. 터치 화면에서는 누른 뒤에도 남으므로 `@media (hover: hover)`에서만 적용한다 |
| `Click` | `:active` |
| `Disabled` | `:disabled`. 앱에서 `disabled`를 넘기면 적용된다 |

- 캔버스, 섹션, 프레임에 놓은 인스턴스만 상태로 읽는다. 다른 컴포넌트 안에 있으면 일반 인스턴스다. 이름의 대소문자는 구분하지 않는다.
- 상태 인스턴스는 별도 컴포넌트나 `Instance` 스토리로 만들지 않고, 메인 컴포넌트와 다른 스타일만 그 CSS에 넣는다. 글자는 메인 컴포넌트의 것을 쓴다.
- 이름이 `Button`으로 시작하는 컴포넌트만 지원한다. 같은 상태가 둘 이상이거나 레이어 구조가 메인 컴포넌트와 다르면 그 컴포넌트만 변환 오류로 처리한다.
- `strict` 검사는 메인 컴포넌트에만 적용한다. 상태에서 Variable에 연결하지 않은 색은 동기화 PR 본문에 나온다.
- 다른 인스턴스에서 바꾼 색은 `style`로 넘기므로 상태별 색보다 우선한다. 색을 바꾼 버튼에도 상태가 필요하면 메인 컴포넌트를 새로 만든다.
- 컴포넌트 세트(`COMPONENT_SET`)는 변환하지 않고 이 방식으로 바꾸라는 오류를 낸다.

## 페이지별 출력

Figma URL로 변환하면 `<프로젝트>/<파일 키>/<페이지 이름>/`에 TSX·CSS·스토리·`index.ts`·`manifest.json`을 만들고, `tokens.css`는 프로젝트 폴더에서 함께 쓴다. 다른 페이지에는 같은 컴포넌트 이름을 쓸 수 있다.

- 페이지 이름은 영문 대문자로 시작하고 영문·숫자·공백만 쓴다. 폴더·import·CSS에는 공백을 뺀 이름을 쓰고(`Sample 2` → `Sample2`) Storybook에는 Figma 이름을 그대로 표시한다. 형식이 다르거나 한 파일에서 이름이 겹치면(대소문자나 공백만 다른 경우 포함) 페이지 ID를 표시하고 중단한다. Figma에서 이름을 바꾼 뒤 다시 변환한다.
- Storybook은 `프로젝트/페이지/컴포넌트`로 분류한다. 같은 프로젝트의 다른 파일이 이미 쓰는 페이지 이름이면 중단한다. 프로젝트 이름은 Figma에서 읽고, 바뀌면 파일 전체를 변환할 때 폴더를 옮기고, 동기화할 때 토큰 파일도 옮긴다.
- CSS 클래스에는 `figma-test__actions__button-primary`처럼 프로젝트와 페이지 이름을, CSS 변수에는 `--test__color-primary`처럼 프로젝트 이름을 넣는다. 프로젝트 이름은 소문자로 바꾸고 글자·숫자가 아닌 문자는 `-`로 바꾼다. 그 결과가 겹치는 프로젝트를 함께 동기화하면 중단한다.
- Variable과 스타일 ID는 Figma 파일 안에서만 고유하므로 토큰에 파일 키를 함께 적고, 변환 중인 파일의 토큰만 연결한다.
- 외부 라이브러리 컴포넌트(`remote`)의 인스턴스는 그 노드를 직접 지정할 때만 변환한다.
- 변환 결과가 원본과 같은 인스턴스는 같은 페이지든 다른 페이지든 만들지 않는다. 같은 원본을 똑같이 변경한 인스턴스가 여러 개면 파일에서 처음 나오는 것만 만든다. 그런 인스턴스만 있는 페이지는 폴더도 만들지 않는다.
- 색·곡률·크기·글자만 바꾼 인스턴스는 놓인 페이지와 관계없이 원본 컴포넌트의 스토리에 표시한다. 그 인스턴스만 골라 변환하면 바뀌는 파일이 없으므로 원본이나 파일 전체를 변환한다.
- 페이지의 원본 컴포넌트를 `index.ts`에 모으며, 패키지는 이를 `@sprout-woof/design-system/<프로젝트>/<페이지>`로 내보낸다.
- 페이지 이름이 바뀌거나 컴포넌트가 다른 페이지로 옮겨지면 이전 생성 파일을 지운다. 일부만 변환해 다시 쓰지 않는 스토리가 깨질 때는 쓰기 전에 중단하므로 페이지나 파일 전체를 변환한다.
- 같은 페이지의 `Button/Primary`와 `ButtonPrimary`처럼 React 이름이 겹치면 오류다.

`--input` JSON 변환에는 페이지 정보가 없을 수 있으므로 `--out`에 바로 저장한다.

## Storybook 문서

원본 컴포넌트의 Docs에는 디자이너가 볼 레이어 구조, 지킬 것, 바꿀 수 있는 글자를 자동으로 적고, 코드에서 쓰는 법은 접힌 `개발자용`에 둔다. 내용은 스토리의 `parameters.guide`에 있고 `scripts/figma/output/docs.mjs`가 만든다. 컴포넌트 종류별 설명은 `scripts/figma/components/`의 각 파일에 있는 `docs`에 적는다(`notes`는 디자이너용, `code`는 개발자용). 사람이 쓰는 안내는 `stories/*.mdx`에 있으며, 디자이너가 읽으므로 코드를 넣지 않는다. 미리보기는 생성된 스토리와 컴포넌트를 가져와 쓴다. `stories/ChatInput.tsx`는 샘플을 조립한 가이드용 그림이며 패키지로 내보내지 않는다. Figma에서 그 샘플의 이름을 바꾸거나 지우면 가이드의 import도 고친다.

## 컴포넌트가 받는 값

Figma의 글자를 기본값으로 쓰고, 넘긴 값만 바뀐다. `className`과 `style`은 가장 바깥 요소에 적용한다.

| 컴포넌트 | 글자·선택지 | 값과 이벤트 |
| --- | --- | --- |
| 이름이 `Button`으로 시작 | `children`(글자 레이어가 하나일 때) | `<button>`의 모든 속성 |
| `TextInput/Default` | `label`, `placeholder` | `<input>`의 모든 속성, `labelStyle`, `fieldStyle` |
| `Checkbox/Default` | `label` | `<input>`의 모든 속성 |
| `Select/Native` | `label`, `placeholder`, `options` | `<select>`의 속성(`multiple` 제외) |
| `Select/Dropdown` | `label`, `placeholder`, `options` | `value`, `defaultValue`, `onValueChange`, `name`, `disabled` |
| `RadioGroup/Default` | `label`, `options` | `value`, `defaultValue`, `onValueChange`, `name`, `required`, `<fieldset>`의 속성 |
| `Details/Default` | `summary`, `children` | `<details>`의 모든 속성 |
| `Snackbar/…` | `children`, `actionText` | `duration`(밀리초, 기본 4000, 0이면 유지), `onClose`, `onAction` |
| `Banner/…` | 글자 레이어 이름, `actionText` | `onClose`, `onAction` |
| `Dialog/…` | `title`, 글자 레이어 이름, `confirmText`, `cancelText` | `open`, `onClose`, `onConfirm` |
| `Tooltip/…` | `text` | `children`(설명을 붙일 요소 하나), `placement`(`top`·`bottom`) |
| `Calendar/…` | 없음(달과 날짜는 계산) | `value`, `defaultValue`, `onValueChange`, `min`, `max`, `isDateDisabled`, `name`, `locale` |
| 그 밖의 컴포넌트 | 글자 레이어 이름(`Sub Title` → `subTitle`) | `<div>`의 모든 속성 |

- `options`에는 글자(`'카드'`)나 값과 글자(`{ value: 'card', label: '카드' }`)를 넣는다.
- `RadioGroup/Default`를 폼으로 제출하려면 `name`을 넘긴다.
- 글자 레이어 이름이 글자 내용과 같거나, 영문으로 시작하지 않거나, 겹치거나, React·HTML에서 이미 쓰는 이름이면 props로 만들지 않고 글자를 고정한다. 바꿔 써야 하는 글자 레이어에는 Figma에서 `Title`처럼 이름을 붙인다. 레이어 이름을 바꾸면 props 이름도 바뀐다.

## 컴포넌트 안의 인스턴스

다른 컴포넌트의 인스턴스를 넣어 만든 컴포넌트는 원본을 import하고 바뀐 글자와 스타일만 넘긴다. 원본 코드가 바뀌면 함께 바뀌고, 안에 넣은 입력창에도 입력할 수 있다. Storybook에서는 바깥 컴포넌트에만 나오며, 원본의 인스턴스 스토리로는 만들지 않는다. 사용한 원본의 ID는 manifest의 `uses`에 기록한다.

```tsx
<TextInputDefault placeholder={placeholder} style={{ flex: '1 1 0', minWidth: '0', width: 'auto' }} onChange={onTextInputChange} />
<ButtonPrimary style={{ backgroundColor: '#E61A1A' }} onClick={onButtonClick}>{label}</ButtonPrimary>
```

- 인스턴스 레이어의 이름은 바꿔도 된다. `Dialog`의 `Confirm`처럼 동작을 정하는 이름을 붙인 버튼 인스턴스도 원본을 쓴다.
- 안쪽 글자는 바깥 컴포넌트의 props로도 받는다. 이름 규칙은 [위](#컴포넌트가-받는-값)와 같으므로, 버튼 두 개의 글자 레이어가 모두 `Label`이면 props로 만들지 않고 글자를 고정한다.
- 다음은 원본을 쓰지 않고 모양을 복사한다. 안쪽 레이어의 모양을 바꾼 인스턴스(`TextInput/Default`의 `Label`과 `Field`는 제외), 원본이 이 파일에 없거나 변환되지 않은 인스턴스, 화면 위에 뜨는 `Snackbar`·`Dialog`·`Tooltip`, 버튼·달력·툴팁 안의 인스턴스, 표시 여부나 클릭 동작이 연결된 레이어가 안에 있는 인스턴스. 앱에 영향이 있는 경우는 동기화 결과의 "Figma와 다르게 나오는 부분"에 적는다.
- 안쪽 컴포넌트의 이벤트는 바깥 컴포넌트의 props로 받는다. 이름은 안쪽 컴포넌트 이름의 첫 구간과 이벤트를 이어 만들고(`TextInput/Default`의 `onChange` → `onTextInputChange`), 받는 값은 원래 이벤트와 같다. 모양을 복사한 버튼의 클릭도 받는다.
- 첫 구간이 같은 컴포넌트가 여러 개면 레이어 이름을 쓴다(`SendButton` → `onSendButtonClick`). 레이어 이름도 겹치거나 영문이 아니면 이벤트를 만들지 않고 동기화 결과에 적는다. 같은 종류를 더 넣거나 레이어 이름을 바꾸면 이벤트 이름도 바뀐다.
- `Dialog`의 `Confirm`처럼 이름으로 정한 버튼은 `onConfirm` 같은 원래 이벤트를 쓴다.
- 컴포넌트 하나만 변환해도 그 안에서 쓰는 원본을 함께 변환한다. 원본의 이름을 바꾸거나 지울 때 이전 출력이 그 원본을 쓰고 있으면 중단하므로 파일 전체를 변환한다.

## 이름으로 동작하는 컴포넌트

모양은 Figma에 그린 그대로 쓰고, 이름의 첫 구간으로 동작을 정한다. `Snackbar/Error`처럼 뒤 구간은 자유롭게 붙인다. 프로토타입 연결은 필요 없으며, 있어도 무시한다. 아래 레이어 이름은 Figma에서 똑같이 적는다.

| 이름 | 필요한 레이어 | 선택 레이어 | 동작 |
| --- | --- | --- | --- |
| `Snackbar/…` | 글자 `Message` | `Close`, `Action` | 화면 아래 가운데에 나타나 `duration` 뒤에 사라진다. 마우스를 올리거나 포커스가 있으면 멈춘다. |
| `Banner/…` | `Close` | `Action` | `Close`를 누르면 닫힌다. |
| `Dialog/…` | 글자 `Title` | `Close`, `Cancel`, `Confirm` | `open`이 `true`일 때 뒤 화면을 막고 나타난다. `Close`·`Cancel`, 바깥 클릭, Esc가 `onClose`를 부른다. |
| `Tooltip/…` | 글자 `Text` | 없음 | `children`에 마우스를 올리거나 키보드로 이동하면 나타나고 Esc로 닫힌다. |
| `Calendar/…` | `Previous`, 글자 `Title`, `Next`, `Weekdays`(글자 7개), `Days`(안에 `Day`) | `Days` 안의 `DaySelected`, `DayToday`, `DayOutside`, `DayDisabled` | 한 달 달력에서 날짜 하나를 고른다. 방향키, Home·End, Page Up·Page Down으로 이동한다. |

- `Close`, `Cancel`, `Confirm`, `Action` 레이어는 글자, 프레임, 버튼 인스턴스 중 무엇이든 버튼이 된다. `Close`에 글자가 없거나 `×` 같은 기호만 있으면 `×`로 그리고, 화면 낭독기에는 `closeLabel`(기본값 `닫기`)을 읽어 준다.
- 달력은 `Days` 안의 상태별 첫 레이어에서 모양만 읽고 날짜는 직접 계산하므로 한 주만 그려도 된다. `Day/Selected`처럼 컴포넌트 이름 그대로인 인스턴스도 인식한다. 그리지 않은 상태는 굵기, 테두리, 투명도로 구분한다.
- 달력의 날짜 값은 `2026-01-15` 형식의 글자다. 한 주의 시작은 `Weekdays`의 첫 글자가 `월`이나 `Mon`이면 월요일, 아니면 일요일이다.
- `onConfirm`과 `onAction`은 호출만 하고 닫지 않는다. 처리가 끝난 뒤 앱에서 닫는다.
- 닫힌 스낵바와 배너를 다시 띄우려면 컴포넌트를 다시 렌더링한다. 예: `{saved && <SnackbarDefault onClose={() => setSaved(false)}>저장했습니다</SnackbarDefault>}`

## 컴포넌트 이름과 HTML 의미

Figma 컴포넌트 이름의 첫 구간에는 `Button`, `TextInput`, `Checkbox`, `Select`, `RadioGroup`처럼 용도를 적는다. 뒤 구간은 `Primary`, `Native`, `Dropdown`, `Default` 등 디자인 변형과 동작 방식을 나타낸다. `Select/Native`는 브라우저 기본 `<select>`, `Select/Dropdown`은 Trigger와 Options로 구성된 선택형 목록, `RadioGroup/Default`는 보이는 라디오 항목들의 묶음이다. 선택형 목록과 정보 펼침 영역을 모두 `Dropdown`으로 이름 짓지 않는다. 위 이름과 레이어 계약에 맞는 샘플은 Figma 노드에서 HTML 컨트롤로 변환한다. 그 외 루트는 `<div>`로 만든다.

Storybook의 TextInput·Checkbox·Select/Native·Details는 각각 [Figma 컴포넌트 샘플](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=18-2)의 노드에서 생성한다. `Select/Native`의 옵션은 닫힌 디자인을 유지하기 위해 숨긴 `Options` 레이어에서 읽는다. [Select/Dropdown](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=32-15)과 [RadioGroup/Default](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=32-27)도 Figma 레이어의 텍스트와 세트 구조를 읽어 생성한다. `TextInput/Default`는 색, 테두리, 모서리, 여백, 글꼴을 Figma 레이어에서 읽는다. Figma에는 안내 글자만 있으므로 입력한 글자는 `Label`의 색을 쓴다. `Label`을 숨기면 화면에는 보이지 않고 화면 낭독기만 읽는다. 바깥 크기에 맞춰 입력칸도 늘어나게 하려면 `Field`의 너비를 Fill로 둔다. 나머지 의미 컨트롤의 CSS는 샘플 디자인에 맞춘 고정 스타일이며, 레이어의 색·크기 변경을 모두 자동 반영하지 않는다. 링크 목적지와 이동 action은 앱 DB에서 관리한다.

[Visibility/Example](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=45-17)은 기존 Button/Primary 인스턴스 두 개의 클릭으로 Boolean 변수를 변경하고, 그 변수에 연결된 Button/Outline 인스턴스를 숨기거나 다시 보인다. 파일 변환 시 React·CSS와 Storybook 동작 검사를 함께 생성한다.

Figma 편집 캔버스에서 클릭하면 노드가 선택된다. 동작을 실행하려면 [Visibility interaction / Play 프레임](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=49-18)을 선택하고 오른쪽 위 **Present(재생)**를 누른 뒤, 열린 프로토타입에서 **Hide target**과 **Show target**을 누른다. 이 프레임은 프로토타입 시작점으로 등록돼 있다.

세트 검사는 변환 시 실행한다. `Select/Dropdown`에서 `Trigger` 또는 `Options`가 없거나 중복되거나, `Option`의 `Label`이 없으면 오류다. `RadioGroup/Default`에서 `Legend`, `RadioOption`의 `Radio` 또는 `Label`이 없으면 오류다. 같은 이름의 옵션도 오류다. `--input`에 Figma JSON을 전달하면서 `--url`을 함께 지정하면 원본 링크를 생성 주석과 manifest에 남긴다.

Figma URL로 변환하면 생성 TSX 주석과 `manifest.json`의 `source_url`에 실제 파일 키·노드 ID의 원본 링크를 남긴다. `--input` JSON만으로 변환할 때 파일 키를 알 수 없으면 링크를 만들지 않는다.

페이지 URL을 조회하면 컴포넌트와 인스턴스 노드를 함께 찾는다. 인스턴스는 Figma의 `componentId`, `overrides`, 현재 렌더링 속성을 읽는다. 지원하는 렌더링 결과가 원본 컴포넌트나 앞선 인스턴스와 같으면 아무것도 만들지 않는다. 결과가 다르면 Storybook에 `Instance <node-id>` 스토리를 만든다. 가장 바깥 레이어의 색·곡률·크기·여백이나 props로 받는 글자만 다르면 원본 컴포넌트에 바뀐 값을 넘기고, 그 값을 원본의 manifest 항목 `instances`에 기록한다. 안쪽 레이어의 모양이 다르거나 원본이 이 파일에 없으면 노드 ID가 붙은 React 함수와 CSS를 따로 만들며, 패키지로는 내보내지 않는다. 등록한 대상을 다시 변환해 PR을 여는 방법은 [README의 Figma 동기화](../README.md#figma-동기화)를 따른다.
