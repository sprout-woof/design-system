# Figma → React 대응 기준

변환기는 Figma 노드 API 응답을 읽어 TSX와 CSS를 만든다. 대응 값의 원본은 [`scripts/figma/mappings.mjs`](../scripts/figma/mappings.mjs)이며, 계산이 필요한 속성은 `styles.mjs`와 `tokens.mjs`에서 처리한다. Figma 노드의 좌표·색·문자 데이터는 실행 시 읽고, React 컴포넌트별 값을 상수 파일에 복사해 두지 않는다.

| Figma 입력 | 생성 결과 | 기준 |
| --- | --- | --- |
| `COMPONENT`·`FRAME`·`INSTANCE` | React 함수 1개 | 루트로 선택할 수 있는 노드 타입이다. |
| 이름 `Button/Primary` | `ButtonPrimary` 함수 | `/`로 나눈 PascalCase 구간을 이어 붙인다. |
| 이름이 `Button`으로 시작 | `<button type="button">` | 아래의 세트 규칙과 일치하지 않는 다른 루트는 `<div>`, 텍스트는 `<span>`이다. |
| `TextInput/Default` | `<label>` + `<input type="text">` | `Label`과 `Field/Placeholder` 텍스트를 읽는다. |
| `Checkbox/Default` | `<label>` + `<input type="checkbox">` | `Box`와 `Label` 레이어를 요구한다. |
| `Select/Native` | `<label>` + `<select>/<option>` | `Label`, `Field/Placeholder`, 숨김 `Options/Option` 텍스트를 읽는다. 옵션이 없으면 변환 오류다. |
| `Details/Default` | `<details>/<summary>` | `Summary`와 `Content` 텍스트를 읽는다. |
| `Select/Dropdown` | 선택 전용 combobox + listbox | `Trigger`와 `Options`를 정확히 한 개씩 둔다. `Trigger`에는 `SelectedValue`와 `Chevron`, `Options`에는 한 개 이상의 `Option/Label`을 둔다. |
| `RadioGroup/Default` | `<fieldset>` + 라디오 입력 | `Legend`와 한 개 이상의 `RadioOption`을 둔다. 각 항목에는 `Radio`와 `Label`을 정확히 한 개씩 둔다. |
| `interactions: ON_CLICK → SET_VARIABLE(BOOLEAN)` + 대상의 `boundVariables.visible` | React 클릭 이벤트와 표시 상태, Storybook 클릭 검사 | 클릭 동작과 표시 대상이 같은 컴포넌트 트리 안에 있어야 한다. 여러 버튼이 같은 변수를 설정할 수 있다. |
| `layoutMode: HORIZONTAL`·`VERTICAL` | `display: flex`, `flex-direction: row`·`column` | 자식이 들어가는 방향을 보존한다. |
| `primaryAxisAlignItems` | `justify-content` | 주축의 `MIN`·`CENTER`·`MAX`·간격 분배 값을 대응한다. |
| `counterAxisAlignItems` | `align-items` | 교차축의 `MIN`·`CENTER`·`MAX`·`BASELINE`을 대응한다. |
| `itemSpacing`, `padding*` | `gap`, `padding-*` | 바인딩된 Variable ID가 토큰에 있으면 CSS `var(...)`를 사용한다. 없으면 Figma 숫자를 px로 쓴다. |
| `boundVariables`의 채우기 색 ID | CSS `var(--<프로젝트>__...)` | `design-data/<프로젝트>/tokens.json`의 `$extensions.figma.fileKey`·`variableId`와 일치해야 한다. |
| 단색 `fills` | `color` 또는 `background-color` | 텍스트는 `color`, 다른 노드는 `background-color`다. 매칭되는 Variable이 없으면 단색 RGB 값을 쓴다. |
| `cornerRadius`, `boundVariables.rectangleCornerRadii` | `border-radius` | 네 모서리가 같은 등록된 Variable에 연결되면 CSS `var(...)`를 사용하고, 그 외에는 숫자를 px로 쓴다. |
| `style.fontFamily`·`fontSize`·`fontWeight`·`lineHeightPx` | 대응 CSS 글꼴 속성 | 값이 있는 텍스트 노드에만 출력한다. |
| `absoluteBoundingBox` | `width`·`height`; 기존 절대 배치의 `left`·`top` | Figma의 절대 좌표에서 부모와의 차이를 계산한다. Auto Layout의 자식은 좌표를 쓰지 않는다. |

`--strict-layout`은 자식이 있는 노드에 가로·세로 Auto Layout을 요구하고, 절대 배치 자식과 Variable에 연결되지 않은 0이 아닌 간격·패딩을 보고한다. 일반 변환은 기존 절대 배치 샘플을 비교하기 위해 계속 허용한다.

`--strict-design`은 이 레이아웃 검사와 함께 단색 채우기 및 0이 아닌 모서리 반경이 등록된 Figma Variable에 연결됐는지 검사한다. 값만 토큰과 같아도 Variable 연결이 없으면 오류로 보고한다.

현재 `GRID`, Auto Layout 줄바꿈, 이미지·SVG, variant, Variable 별칭·모드 추출은 대응하지 않는다. 프로토타입은 한 노드의 `ON_CLICK`과 Boolean `SET_VARIABLE`로 같은 컴포넌트 안의 레이어 표시 여부를 바꾸는 경우만 변환한다. 그 외 트리거·액션, 표시 대상이 없는 변수 변경, 표시 여부 변수에 묶인 클릭 노드, 중첩 인터랙티브 컨트롤, 중첩된 표시 여부 변수 연결은 변환 오류로 처리한다. 인스턴스는 Figma가 반환한 현재 노드의 지원 속성을 원본과 비교하며, 모든 override 유형의 의미 변환을 보장하지 않는다. 이 값들을 사용한 디자인은 생성물만 보고 완전한 변환으로 간주하면 안 된다. [Figma 노드 API 필드 정의](https://developers.figma.com/docs/rest-api/file-node-types/)를 기준으로 지원 범위를 확장한다.

## 페이지별 출력

Figma URL로 변환하면 `<프로젝트>/<파일 키>/<페이지 이름>/`에 TSX·CSS·스토리·`index.ts`·`manifest.json`을 만들고, `tokens.css`는 프로젝트 폴더에서 함께 쓴다. 다른 페이지에는 같은 컴포넌트 이름을 쓸 수 있다.

- 페이지 이름은 영문 대문자로 시작하고 영문·숫자·공백만 쓴다. 폴더·import·CSS에는 공백을 뺀 이름을 쓰고(`Sample 2` → `Sample2`) Storybook에는 Figma 이름을 그대로 표시한다. 형식이 다르거나 한 파일에서 이름이 겹치면(대소문자나 공백만 다른 경우 포함) 페이지 ID를 표시하고 중단한다. Figma에서 이름을 바꾼 뒤 다시 변환한다.
- Storybook은 `프로젝트/페이지/컴포넌트`로 분류한다. 같은 프로젝트의 다른 파일이 이미 쓰는 페이지 이름이면 중단한다. 프로젝트 이름은 Figma에서 읽고, 바뀌면 파일 전체를 변환할 때 폴더를 옮기고, 동기화할 때 토큰 파일도 옮긴다.
- CSS 클래스에는 `figma-test__actions__button-primary`처럼 프로젝트와 페이지 이름을, CSS 변수에는 `--test__color-primary`처럼 프로젝트 이름을 넣는다. 프로젝트 이름은 소문자로 바꾸고 글자·숫자가 아닌 문자는 `-`로 바꾼다. 그 결과가 겹치는 프로젝트를 함께 동기화하면 중단한다.
- Variable ID는 Figma 파일 안에서만 고유하므로 토큰에 파일 키를 함께 적고, 변환 중인 파일의 토큰만 연결한다.
- 변환 결과가 원본과 같은 인스턴스는 같은 페이지든 다른 페이지든 만들지 않는다. 같은 원본을 똑같이 변경한 인스턴스가 여러 개면 파일에서 처음 나오는 것만 만든다. 그런 인스턴스만 있는 페이지는 폴더도 만들지 않는다.
- 색·곡률·크기·글자만 바꾼 인스턴스는 놓인 페이지와 관계없이 원본 컴포넌트의 스토리에 표시한다. 그 인스턴스만 골라 변환하면 바뀌는 파일이 없으므로 원본이나 파일 전체를 변환한다.
- 페이지의 원본 컴포넌트를 `index.ts`에 모으며, 패키지는 이를 `@sprout-woof/design-system/<프로젝트>/<페이지>`로 내보낸다.
- 페이지 이름이 바뀌거나 컴포넌트가 다른 페이지로 옮겨지면 이전 생성 파일을 지운다. 일부만 변환해 다시 쓰지 않는 스토리가 깨질 때는 쓰기 전에 중단하므로 페이지나 파일 전체를 변환한다.
- 같은 페이지의 `Button/Primary`와 `ButtonPrimary`처럼 React 이름이 겹치면 오류다.

`--input` JSON 변환에는 페이지 정보가 없을 수 있으므로 `--out`에 바로 저장한다.

## 컴포넌트가 받는 값

Figma의 글자를 기본값으로 쓰고, 넘긴 값만 바뀐다. `className`과 `style`은 가장 바깥 요소에 적용한다.

| 컴포넌트 | 글자·선택지 | 값과 이벤트 |
| --- | --- | --- |
| 이름이 `Button`으로 시작 | `children`(글자 레이어가 하나일 때) | `<button>`의 모든 속성 |
| `TextInput/Default` | `label`, `placeholder` | `<input>`의 모든 속성 |
| `Checkbox/Default` | `label` | `<input>`의 모든 속성 |
| `Select/Native` | `label`, `placeholder`, `options` | `<select>`의 속성(`multiple` 제외) |
| `Select/Dropdown` | `label`, `placeholder`, `options` | `value`, `defaultValue`, `onValueChange`, `name`, `disabled` |
| `RadioGroup/Default` | `label`, `options` | `value`, `defaultValue`, `onValueChange`, `name`, `required`, `<fieldset>`의 속성 |
| `Details/Default` | `summary`, `children` | `<details>`의 모든 속성 |
| 그 밖의 컴포넌트 | 글자 레이어 이름(`Sub Title` → `subTitle`) | `<div>`의 모든 속성 |

- `options`에는 글자(`'카드'`)나 값과 글자(`{ value: 'card', label: '카드' }`)를 넣는다.
- `RadioGroup/Default`를 폼으로 제출하려면 `name`을 넘긴다.
- 글자 레이어 이름이 글자 내용과 같거나, 영문으로 시작하지 않거나, 겹치거나, React·HTML에서 이미 쓰는 이름이면 props로 만들지 않고 글자를 고정한다. 바꿔 써야 하는 글자 레이어에는 Figma에서 `Title`처럼 이름을 붙인다. 레이어 이름을 바꾸면 props 이름도 바뀐다.

## 컴포넌트 이름과 HTML 의미

Figma 컴포넌트 이름의 첫 구간에는 `Button`, `TextInput`, `Checkbox`, `Select`, `RadioGroup`처럼 용도를 적는다. 뒤 구간은 `Primary`, `Native`, `Dropdown`, `Default` 등 디자인 변형과 동작 방식을 나타낸다. `Select/Native`는 브라우저 기본 `<select>`, `Select/Dropdown`은 Trigger와 Options로 구성된 선택형 목록, `RadioGroup/Default`는 보이는 라디오 항목들의 묶음이다. 선택형 목록과 정보 펼침 영역을 모두 `Dropdown`으로 이름 짓지 않는다. 위 이름과 레이어 계약에 맞는 샘플은 Figma 노드에서 HTML 컨트롤로 변환한다. 그 외 루트는 `<div>`로 만든다.

Storybook의 TextInput·Checkbox·Select/Native·Details는 각각 [Figma 컴포넌트 샘플](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=18-2)의 노드에서 생성한다. `Select/Native`의 옵션은 닫힌 디자인을 유지하기 위해 숨긴 `Options` 레이어에서 읽는다. [Select/Dropdown](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=32-15)과 [RadioGroup/Default](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=32-27)도 Figma 레이어의 텍스트와 세트 구조를 읽어 생성한다. 현재 의미 컨트롤들의 CSS는 샘플 디자인에 맞춘 고정 스타일이며, 레이어의 색·크기 변경을 모두 자동 반영하지 않는다. 링크 목적지와 이동 action은 앱 DB에서 관리한다.

[Visibility/Example](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=45-17)은 기존 Button/Primary 인스턴스 두 개의 클릭으로 Boolean 변수를 변경하고, 그 변수에 연결된 Button/Secondary 인스턴스를 숨기거나 다시 보인다. 파일 변환 시 React·CSS와 Storybook 동작 검사를 함께 생성한다.

Figma 편집 캔버스에서 클릭하면 노드가 선택된다. 동작을 실행하려면 [Visibility interaction / Play 프레임](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=49-18)을 선택하고 오른쪽 위 **Present(재생)**를 누른 뒤, 열린 프로토타입에서 **Hide target**과 **Show target**을 누른다. 이 프레임은 프로토타입 시작점으로 등록돼 있다.

세트 검사는 변환 시 실행한다. `Select/Dropdown`에서 `Trigger` 또는 `Options`가 없거나 중복되거나, `Option`의 `Label`이 없으면 오류다. `RadioGroup/Default`에서 `Legend`, `RadioOption`의 `Radio` 또는 `Label`이 없으면 오류다. 같은 이름의 옵션도 오류다. `--input`에 Figma JSON을 전달하면서 `--url`을 함께 지정하면 원본 링크를 생성 주석과 manifest에 남긴다.

Figma URL로 변환하면 생성 TSX 주석과 `manifest.json`의 `source_url`에 실제 파일 키·노드 ID의 원본 링크를 남긴다. `--input` JSON만으로 변환할 때 파일 키를 알 수 없으면 링크를 만들지 않는다.

페이지 URL을 조회하면 컴포넌트와 인스턴스 노드를 함께 찾는다. 인스턴스는 Figma의 `componentId`, `overrides`, 현재 렌더링 속성을 읽는다. 지원하는 렌더링 결과가 원본 컴포넌트나 앞선 인스턴스와 같으면 아무것도 만들지 않는다. 결과가 다르면 Storybook에 `Instance <node-id>` 스토리를 만든다. 가장 바깥 레이어의 색·곡률·크기·여백이나 props로 받는 글자만 다르면 원본 컴포넌트에 바뀐 값을 넘기고, 그 값을 원본의 manifest 항목 `instances`에 기록한다. 안쪽 레이어의 모양이 다르거나 원본이 이 파일에 없으면 노드 ID가 붙은 React 함수와 CSS를 따로 만들며, 패키지로는 내보내지 않는다. 등록한 대상을 다시 변환해 PR을 여는 방법은 [README의 Figma 동기화](../README.md#figma-동기화)를 따른다.
