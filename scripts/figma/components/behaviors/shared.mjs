export const callbacks = (events) => events.map((event) => `${event}?: () => void`);

/** State of a component that starts open and closes itself. */
export const CLOSE_STATE = `  const [open, setOpen] = useState(true);
  function close() { setOpen(false); onClose?.(); }
`;

/** Test code that finds a button by its spoken name. */
export const press = (label) => `within(document.body).getByRole('button', { name: ${JSON.stringify(label)} })`;

/** The story of a component that closes itself: it keeps a button that shows it again. */
export function closableStory({ behavior, component, callOthers, closing }, { args = [], frame = (content) => `    <>${content}</>`, check, extra = '' }) {
  const element = `{shown ? <${component} {...args} onClose={() => { args.onClose?.(); setShown(false); }} /> : <button type="button" onClick={() => setShown(true)}>다시 보기</button>}`;
  return {
    imports: "import { useState } from 'react';\n",
    args: [...args, ...behavior.events.map((event) => `${event}: fn()`)].join(', '),
    render: `  render: function Render(args) {
    const [shown, setShown] = useState(true);
    return (
  ${frame(element)}
    );
  },
`,
    play: [
      ...callOthers,
      ...(closing ? [`    await userEvent.click(${press(closing)});`, '    await expect(args.onClose).toHaveBeenCalledTimes(1);', `    await userEvent.click(${press('다시 보기')});`] : []),
      check,
    ].join('\n'),
    extra,
  };
}
