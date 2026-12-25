import { callbacks, press } from './shared.mjs';

export default {
  docs: {
    summary: '뒤 화면을 막고 나타나는 대화상자입니다.',
    accepts: '`open`과 `<dialog>`의 속성',
    notes: [
      '글자 레이어 `Title`이 필요합니다. `Close`, `Cancel`, `Confirm`은 넣으면 버튼이 됩니다.',
      '모양은 Figma에 그린 그대로 나옵니다.',
    ],
    code: [
      '`open`이 `true`일 때 보입니다. `onClose`에서 `open`을 `false`로 바꿔야 닫힙니다.',
      '`onConfirm`은 알리기만 하고 닫지 않습니다.',
    ],
    extra: ['open'],
  },
  overlay: true,
  text: ['Title', 'title'],
  buttons: ['Close', 'Cancel', 'Confirm'],
  code({ events }, root) {
    return {
      about: 'Modal dialog shown while open is true. The close buttons, Escape, and a press outside call onClose; set open to false there.',
      element: 'dialog', values: ['useEffect', 'useId', 'useRef'],
      types: ['open?: boolean', ...callbacks(events)],
      parameters: ['open = false', ...events],
      state: `  const titleId = useId();
  const root = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = root.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  function pressOutside(event: MouseEvent<HTMLDialogElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (event.target === event.currentTarget && !inside) onClose?.();
  }
`,
      typeImports: ['MouseEvent'],
      attributes: ' aria-labelledby={titleId} {...props} ref={root}',
      // Browsers may close the dialog on a second Escape without asking, so onClose is also reported from the close event.
      handlers: ' onMouseDown={(event) => { pressOutside(event); props.onMouseDown?.(event); }} onCancel={(event) => { if (event.target !== event.currentTarget) return; event.preventDefault(); onClose?.(); }} onClose={(event) => { if (open && event.target === event.currentTarget) onClose?.(); }}',
      // The browser places a modal dialog itself.
      position: ['margin: auto;', 'max-width: calc(100vw - 32px);', 'max-height: calc(100vh - 32px);'],
      css: `.${root}:not([open]) {\n  display: none;\n}\n\n.${root}::backdrop {\n  background-color: rgba(0, 0, 0, 0.5);\n}`,
      reset: true,
      titled: 'title',
      close: '() => onClose?.()',
    };
  },
  story({ behavior, component, callOthers, closing }) {
    return {
      imports: "import { useState } from 'react';\n",
      args: behavior.events.map((event) => `${event}: fn()`).join(', '),
      render: `  render: function Render(args) {
    const [open, setOpen] = useState(false);
    return <><button type="button" onClick={() => setOpen(true)}>열어 보기</button><${component} {...args} open={open} onClose={() => { args.onClose?.(); setOpen(false); }} /></>;
  },
`,
      play: [
        `    await userEvent.click(${press('열어 보기')});`,
        "    const dialog = within(canvasElement).getByRole<HTMLDialogElement>('dialog');",
        '    await expect(dialog).toBeVisible();',
        ...callOthers,
        closing ? `    await userEvent.click(${press(closing)});` : "    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));",
        '    await waitFor(() => expect(dialog.open).toBe(false));',
        '    await expect(args.onClose).toHaveBeenCalledTimes(1);',
      ].join('\n'), extra: '',
    };
  },
};
