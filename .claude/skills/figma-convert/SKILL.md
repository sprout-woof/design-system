---
name: figma-convert
description: Figma 노드를 React/CSS로 변환하거나 변환기(scripts/figma), 디자인 토큰, 컴포넌트 이름, 생성 스토리, 동기화 흐름을 바꿀 때 사용한다. 생성물과 무관한 Storybook 설정이나 문서 수정에는 사용하지 않는다.
---

# Figma 변환

## 필요한 문서만 읽기

| 작업 | 읽을 문서 |
| --- | --- |
| 속성 대응, HTML 의미, 지원 범위 | `docs/figma-react-mapping.md` |
| 레이아웃·이름 규칙, 동기화 흐름, 데이터 형식 | `.agents/docs/FIGMA_SYNC.md` |
| 변환 명령의 옵션과 출력 위치 | `README.md`의 "Figma → React 변환 스크립트" |

## 절차

1. 대응 값은 `scripts/figma/source/mappings.mjs`, 컴포넌트별 규칙은 `scripts/figma/components/`의 해당 파일에서 고친다. 폴더별 역할은 README의 같은 절에 있다.
2. 변환한다. Storybook에서 보려면 `--out`을 `examples/` 아래로 지정한다.
   `pnpm convert:figma --url '<노드 URL>' --out ./examples/<폴더> --strict-design`
3. `pnpm test`, `pnpm check`, `pnpm validate:design`, `pnpm test:storybook`을 실행한다.
4. 지원 범위나 대응이 바뀌면 `docs/figma-react-mapping.md`를 갱신한다.

토큰은 스크립트가 `FIGMA_ACCESS_TOKEN` 또는 macOS Keychain에서 읽는다. 값을 출력하거나 명령 인자·파일에 적지 않는다. 엄격 검사가 실패하면 검사를 끄지 말고 문제가 된 노드와 속성을 보고한다.
