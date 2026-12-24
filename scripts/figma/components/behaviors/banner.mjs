import { callbacks, CLOSE_STATE, closableStory, press } from './shared.mjs';

export default {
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
