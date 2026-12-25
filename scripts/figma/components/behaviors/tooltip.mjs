export default {
  docs: {
    summary: '마우스를 올리거나 키보드로 이동하면 나타나는 설명입니다.',
    accepts: '`children`(설명을 붙일 요소 하나)과 `placement`(`top`·`bottom`)',
    notes: [
      '글자 레이어 `Text`가 필요합니다.',
      '모양은 Figma에 그린 그대로 나옵니다.',
      'Esc를 누르면 닫힙니다.',
    ],
    child: '<button type="button">도움말</button>',
  },
  overlay: true,
  text: ['Text', 'text'],
  buttons: [],
  events: [],
  code(_behavior, root) {
    return {
      about: 'Shows text while the pointer or keyboard focus is on children. className and style apply to the bubble.',
      element: 'span', values: ['cloneElement', 'useId', 'useState'],
      types: ['children: ReactElement<{ \'aria-describedby\'?: string }>', "placement?: 'top' | 'bottom'"],
      typeImports: ['ReactElement'],
      parameters: ['children', "placement = 'top'"],
      state: `  const id = useId();
  const [open, setOpen] = useState(false);
`,
      attributes: ' {...props} role="tooltip" id={id} data-placement={placement}',
      handlers: '',
      position: ['position: absolute;', 'left: 50%;', 'transform: translateX(-50%);', 'z-index: 1000;'],
      css: `.${root}-anchor {\n  position: relative;\n  display: inline-block;\n}\n\n.${root}[data-placement="top"] {\n  bottom: calc(100% + 8px);\n}\n\n.${root}[data-placement="bottom"] {\n  top: calc(100% + 8px);\n}\n\n.${root}::after {\n  content: "";\n  position: absolute;\n  inset: -8px 0;\n  z-index: -1;\n}`,
      wrap: (jsx) => `<span className="${root}-anchor" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}>\n  {cloneElement(children, { 'aria-describedby': open ? id : undefined })}\n  {open && ${jsx}}\n</span>`,
    };
  },
  story() {
    return {
      imports: '', args: 'children: <button type="button">도움말</button>',
      // Room for the bubble, which is drawn outside its trigger.
      render: `  decorators: [(Story) => <div style={{ padding: '64px 160px' }}><Story /></div>],\n`,
      play: [
        "    const trigger = within(canvasElement).getByRole('button', { name: '도움말' });",
        '    await userEvent.hover(trigger);',
        "    await expect(within(canvasElement).getByRole('tooltip')).toBeVisible();",
        "    await expect(trigger).toHaveAttribute('aria-describedby', within(canvasElement).getByRole('tooltip').id);",
        '    await userEvent.unhover(trigger);',
        "    await expect(within(canvasElement).queryByRole('tooltip')).toBeNull();",
        '    trigger.focus();',
        "    await expect(await within(canvasElement).findByRole('tooltip')).toBeVisible();",
        "    await userEvent.keyboard('{Escape}');",
        "    await expect(within(canvasElement).queryByRole('tooltip')).toBeNull();",
        '    trigger.blur();',
      ].join('\n'), extra: '',
    };
  },
};
