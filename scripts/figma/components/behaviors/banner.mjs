import { callbacks, CLOSE_STATE, closableStory, press } from './shared.mjs';

export default {
  docs: {
    summary: '닫기 버튼이 있는 안내 띠입니다.',
    accepts: '`<div>`의 모든 속성',
    notes: [
      '`Close` 레이어가 필요합니다. `Action`은 넣으면 버튼이 됩니다.',
      '모양은 Figma에 그린 그대로 나옵니다.',
    ],
    code: [
      '다시 띄우려면 컴포넌트를 다시 렌더링합니다.',
    ],
  },
  required: ['Close'],
  buttons: ['Close', 'Action'],
  code({ events }) {
    return {
      about: 'Closes when the close button is pressed. Mount it again to show it again.',
      element: 'div', values: ['useState'], types: callbacks(events), parameters: events,
      state: `${CLOSE_STATE}  if (!open) return null;\n`,
      attributes: ' {...props}', handlers: '', position: null, css: '', close: 'close',
    };
  },
  story(context) {
    return closableStory(context, { check: `    await expect(${press(context.closing)}).toBeVisible();` });
  },
};
