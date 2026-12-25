import { behaviorOf } from '../components/behaviors/index.mjs';
import { controlFor } from '../components/controls/index.mjs';
import { visibleTree } from '../source/nodes.mjs';

const TYPES = { TEXT: '글자', FRAME: '프레임', INSTANCE: '인스턴스', COMPONENT: '컴포넌트', GROUP: '그룹' };
const isButton = (name) => /^Button(?:$|\/)/.test(name);
const BUTTON = {
  summary: '누르는 버튼입니다. 이름이 `Button/`으로 시작하면 모두 버튼이 됩니다.',
  accepts: '`<button>`의 모든 속성. 예: `disabled`, `type="submit"`',
  notes: ['글자 레이어가 하나면 그 글자를 `children`으로 바꿀 수 있습니다.', '색, 크기, 모서리, 여백은 Figma에서 읽습니다. Variable을 연결하면 디자인 토큰을 씁니다.'],
};
const PLAIN = {
  summary: '정해진 동작이 없는 컴포넌트입니다. 모양은 Figma에 그린 그대로입니다.',
  accepts: '`<div>`의 모든 속성',
  notes: ['글자 레이어 이름이 값의 이름이 됩니다. 이름이 겹치거나 글자 내용과 같으면 글자를 고정합니다.'],
};
const COMPOSED = {
  summary: '다른 컴포넌트의 인스턴스를 조립해 만든 컴포넌트입니다. 안에 있는 컴포넌트의 원본이 바뀌면 함께 바뀝니다.',
  accepts: PLAIN.accepts,
  notes: [...PLAIN.notes, '안에 있는 컴포넌트의 입력과 클릭은 아래 이벤트로 받습니다. 같은 종류가 여러 개면 레이어 이름을 `SendButton`처럼 영문으로 다르게 붙여야 이벤트가 생깁니다.'],
};
const CHECKED = [null, '켜거나 끄면', '변경 이벤트. 켜졌는지는 `event.target.checked`', '(event) => console.log(event.target.checked)'];
/** What each kind of event tells the app, by the end of its name. The first match counts. */
const EVENTS = [
  [/ValueChange$/, '다른 값을 고르면', '고른 값(글자)', '(value) => console.log(value)'],
  [/Change$/, '값이 바뀌면', '변경 이벤트. 값은 `event.target.value`', '(event) => console.log(event.target.value)'],
  [/Click$/, '누르면', '클릭 이벤트', "() => console.log('눌렀습니다')"],
  [/Close$/, '닫으면', '없음', "() => console.log('닫았습니다')"],
  [/Action$/, '`Action` 버튼을 누르면', '없음', "() => console.log('눌렀습니다')"],
  [/Confirm$/, '`Confirm` 버튼을 누르면', '없음', "() => console.log('확인했습니다')"],
];
/** component is the Figma name of the one that has the event. */
const eventKind = (name, component) => component === 'Checkbox/Default' ? CHECKED : EVENTS.find(([pattern]) => pattern.test(name)) ?? [null, '', '', '() => {}'];

const oneLine = (value) => String(value).replace(/\s+/g, ' ').trim();
/** Figma texts may contain what Markdown reads as formatting or as the end of a cell. */
const cell = (value) => oneLine(value).replace(/[\\`*_{}[\]<>|~]/g, '\\$&');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${' --- |'.repeat(head.length)}`, ...rows.map((row) => `| ${row.join(' | ')} |`), ''];

/** The layers as an outline. nameOf(id) is the name of a component. Repeated ones are counted, and an instance is not opened, because its component has its own page. */
function outline(node, nameOf, prefix = '') {
  const children = (node.children ?? []).filter((child, index, all) => !index || all[index - 1].name !== child.name || all[index - 1].type !== child.type);
  return children.flatMap((child, index) => {
    const last = index === children.length - 1;
    const at = node.children.indexOf(child);
    let count = 1;
    while (node.children[at + count]?.name === child.name && node.children[at + count].type === child.type) count += 1;
    const source = child.type === 'INSTANCE' && nameOf(child.componentId);
    const about = [source && source !== child.name ? `${source}의 인스턴스` : TYPES[child.type] ?? '도형', child.type === 'TEXT' && count === 1 ? JSON.stringify(oneLine(child.characters ?? '')) : '', child.visible === false ? '숨김' : '', count > 1 ? `${count}개` : ''].filter(Boolean).join(', ');
    return [`${prefix}${last ? '└─' : '├─'} ${child.name} (${about})`, ...(child.type === 'INSTANCE' ? [] : outline(child, nameOf, `${prefix}${last ? '   ' : '│  '}`))];
  });
}

const attribute = ([name, value]) => typeof value === 'string' && !/["\\&\n]/.test(value) ? `${name}="${value}"` : `${name}={${JSON.stringify(value)}}`;

function usage({ name, props, handlers, importPath, extra = [], child }) {
  const { children = child, ...rest } = props;
  const attributes = [...extra, ...Object.entries(rest).map(attribute), ...handlers];
  const open = attributes.length > 1 ? `<${name}\n${attributes.map((line) => `  ${line}\n`).join('')}` : `<${name}${attributes.length ? ` ${attributes[0]}` : ''}`;
  const text = children === child || !/[{}<>&\n]/.test(children) ? children : `{${JSON.stringify(children)}}`;
  return ['```tsx', ...(importPath ? [`import { ${name} } from '${importPath}';`, "import '@sprout-woof/design-system/styles.css';", ''] : []),
    `${open}${children ? `>${attributes.length > 1 ? `\n  ${text}\n` : text}</${name}>` : attributes.length > 1 ? '/>' : ' />'}`, '```', ''];
}

/**
 * The page of a component in Storybook, in Markdown: summary goes above the previews and guide, as lines, below them.
 * events are the names of all callbacks and inner those that come from components inside. used: { name, id } of those components.
 */
export function componentDocs({ node, name, props = {}, events = [], inner = [], used = [], nameOf = () => null, importPath = null }) {
  const control = controlFor(node.name);
  const behavior = behaviorOf(node);
  const { summary, accepts, notes, extra, child } = control?.docs ?? behavior?.docs ?? (isButton(node.name) ? BUTTON : used.length ? COMPOSED : PLAIN);
  const fixedNames = Boolean(control || behavior);
  const from = new Map(inner.map((event) => [event.name, event.component]));
  const kindOf = (event) => eventKind(event, from.get(event) ?? node.name);
  // A control also reads these when they are hidden. Other hidden layers must not reach the public output.
  const shown = control ? { ...node, children: (node.children ?? []).filter((child) => child.visible !== false || ['Label', 'Options'].includes(child.name)).map(visibleTree) } : visibleTree(node);
  return {
    summary,
    guide: [
      '## Figma에서 만드는 법', '', `이 샘플의 레이어입니다.${fixedNames ? ' 직접 만들 때 아래에 적은 레이어의 이름을 똑같이 붙입니다.' : ''}`, '',
      '```text', node.name, ...outline(shown, nameOf), '```', '',
      ...notes.map((note) => `- ${note}`), '',
      ...(used.length ? ['## 안에 있는 컴포넌트', '', ...used.map((item) => `- [${item.name}](?path=/docs/${item.id}--docs)`), ''] : []),
      '## 코드에서 쓰는 법', '', ...usage({ name, props, handlers: events.map((event) => `${event}={${kindOf(event)[3]}}`), importPath, extra, child }),
      '## 받는 값', '', '넘기지 않으면 Figma의 글자를 그대로 씁니다.', '',
      ...(Object.keys(props).length ? table(['이름', 'Figma의 기본값'], Object.entries(props).map(([prop, value]) => [`\`${prop}\``, cell(Array.isArray(value) ? value.join(', ') : value)])) : []),
      `그 밖에 받는 값: ${accepts}. 바깥 모양은 \`style\`과 \`className\`으로 바꿉니다.`, '',
      ...(events.length ? ['## 이벤트', '', ...table(['이름', '언제', '받는 것', ...(inner.length ? ['어디서'] : [])],
        events.map((event) => [`\`${event}\``, kindOf(event)[1], kindOf(event)[2], ...(inner.length ? [from.has(event) ? cell(from.get(event)) : '이 컴포넌트'] : [])]))] : []),
    ],
  };
}
