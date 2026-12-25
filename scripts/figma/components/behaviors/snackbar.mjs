import { callbacks, CLOSE_STATE, closableStory } from './shared.mjs';

const AUTO_CLOSE = `

export const AutoClose: Story = {
  args: { duration: 300 },
  play: async ({ args, canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('status'));
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect(args.onClose).not.toHaveBeenCalled();
    await userEvent.unhover(within(canvasElement).getByRole('status'));
    await waitFor(() => expect(args.onClose).toHaveBeenCalledTimes(1));
  },
};`;

export default {
  overlay: true,
  text: ['Message', 'children'],
  buttons: ['Close', 'Action'],
  code({ events }) {
    return {
      about: 'Closes itself after duration milliseconds, except while the pointer or focus is on it. 0 keeps it open. Mount it again to show it again.',
      element: 'div', values: ['useEffect', 'useRef', 'useState'],
      types: ['duration?: number', ...callbacks(events)],
      parameters: ['duration = 4000', ...events],
      state: `${CLOSE_STATE}  const [paused, setPaused] = useState(false);
  const latest = useRef(close);
  useEffect(() => { latest.current = close; });
  useEffect(() => {
    if (!open || paused || !(duration > 0)) return;
    const timer = setTimeout(() => latest.current(), duration);
    return () => clearTimeout(timer);
  }, [open, paused, duration]);
  if (!open) return null;
`,
      attributes: ` role="status" {...props}`,
      handlers: ' onMouseEnter={(event) => { setPaused(true); props.onMouseEnter?.(event); }} onMouseLeave={(event) => { setPaused(false); props.onMouseLeave?.(event); }} onFocus={(event) => { setPaused(true); props.onFocus?.(event); }} onBlur={(event) => { setPaused(false); props.onBlur?.(event); }}',
      position: ['position: fixed;', 'left: 50%;', 'bottom: 24px;', 'transform: translateX(-50%);', 'z-index: 1000;', 'max-width: calc(100vw - 32px);'],
      css: '',
      close: 'close',
    };
  },
  story(context) {
    return closableStory(context, {
      // The preview stays open; AutoClose shows the timer.
      args: ['duration: 0'],
      frame: (content) => `    <div style={{ position: 'relative', transform: 'translateZ(0)', minWidth: 480, minHeight: 120 }}>${content}</div>`,
      check: "    await expect(within(canvasElement).getByRole('status')).toBeVisible();",
      extra: AUTO_CLOSE,
    });
  },
};
