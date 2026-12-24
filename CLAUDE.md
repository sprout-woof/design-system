# design-system

Figma 변환기, 디자인 데이터, React 컴포넌트, Storybook을 관리하는 공개 저장소.

- 검증: `pnpm check`, `pnpm test`, `pnpm validate:design`. 스토리를 바꾸면 `pnpm test:storybook`도 실행한다.
- `Generated from Figma node` 주석이 있는 파일과 그 CSS·스토리·`index.ts`·manifest는 직접 고치지 않는다. `scripts/figma/`를 고쳐 다시 생성한다.
- 비공개 `app`의 DB·API·업무 로직을 코드, 문서, Issue, PR에 적지 않는다.
- 저장소 경계나 역할을 바꿀 때만 `.agents/docs/ARCHITECTURE.md`를 읽는다.
