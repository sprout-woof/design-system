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

색·간격·반경은 변수로 바인딩하고 초기에는 기본 모드 하나를 사용한다. 반복 요소는 컴포넌트로 만들고 속성을 독립적으로 둔다. 자식 컴포넌트는 INSTANCE로 넣어 원본 `componentId`와 오버라이드를 유지한다. 레이아웃에는 Auto Layout을 우선 쓴다. 연결이 끊긴 레이어 복사본은 별도 노드로 다룬다.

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

Pages의 Figma 동기화 버튼은 인증된 서버 API를 호출한다. Figma·GitHub 비밀값을 Pages 정적 파일에 넣지 않는다. Pages는 변경 PR의 JSON을 공통 렌더러로 그려 미리본다. 앱의 UI 데이터 동기화 버튼은 승인된 JSON을 DB에 적용한다. 디자인 데이터만 바뀌면 앱을 다시 빌드하지 않는다. 렌더러 코드가 바뀌면 앱의 패키지 버전을 갱신한다.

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
