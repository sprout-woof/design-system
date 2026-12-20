# design-system

Figma 디자인 토큰·컴포넌트 정의와 React 컴포넌트를 관리합니다. 첫 시험 컴포넌트는 [Figma Button/Primary](https://www.figma.com/design/o87CApWHofYXTisObUnH6X/test?node-id=2-4)입니다.

```bash
npm install
npm run build
npm run preview
```

사용할 때 `@sprout-woof/design-system/styles.css`를 한 번 가져온 뒤 `Button`을 렌더링합니다.

```tsx
import { Button } from '@sprout-woof/design-system';
import '@sprout-woof/design-system/styles.css';

<Button onClick={() => console.log('clicked')}>Button</Button>
```

`design-data/`에는 첫 Figma 컴포넌트의 원본 ID와 토큰 값을 기록했습니다. 이번 변환은 화면에서 확인한 값을 수동으로 옮긴 시험 구현입니다. Figma 자동 추출과 동기화는 아직 포함하지 않습니다.
