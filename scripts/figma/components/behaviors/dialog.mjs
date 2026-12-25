import { callbacks, press } from './shared.mjs';

export default {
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
