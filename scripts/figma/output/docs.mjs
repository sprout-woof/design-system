import { behaviorOf } from '../components/behaviors/index.mjs';
import { controlFor } from '../components/controls/index.mjs';
import { visibleTree } from '../source/nodes.mjs';
import { STATES } from '../source/states.mjs';

const KINDS = { TEXT: 'text', FRAME: 'frame', GROUP: 'frame', INSTANCE: 'instance', COMPONENT: 'component' };
const isButton = (name) => /^Button(?:$|\/)/.test(name);
const BUTTON = {
  summary: '누르는 버튼입니다. 이름이 `Button/`으로 시작하면 모두 버튼이 됩니다.',
  accepts: '`<button>`의 모든 속성. 예: `disabled`, `type="submit"`',
  notes: ['글자 레이어는 하나만 둡니다. 두 개 이상이면 글자가 고정됩니다.', '색, 크기, 모서리, 여백은 Figma에서 읽습니다. Variable을 연결하면 디자인 토큰을 씁니다.'],
};
const PLAIN = {
  summary: '정해진 동작이 없는 컴포넌트입니다. 모양은 Figma에 그린 그대로입니다.',
  accepts: '`<div>`의 모든 속성',
  notes: ['화면마다 바꿔 써야 하는 글자 레이어에는 `Title`처럼 영문 이름을 붙입니다. 이름이 겹치거나 글자 내용과 같으면 글자가 고정됩니다.'],
  code: ['글자 레이어의 이름이 값의 이름이 됩니다(`Sub Title` → `subTitle`).'],
};
const COMPOSED = {
  summary: '다른 컴포넌트의 인스턴스를 조립해 만든 컴포넌트입니다. 안에 있는 컴포넌트의 원본이 바뀌면 함께 바뀝니다.',
  accepts: PLAIN.accepts,
  notes: [...PLAIN.notes, '버튼처럼 같은 종류를 여러 개 넣으면 레이어 이름을 `SendButton`처럼 영문으로 다르게 붙입니다. 그래야 어느 버튼을 눌렀는지 구분합니다.'],
  code: PLAIN.code,
};
const CHECKED = [null, '켜거나 끄면', '변경 이벤트. 켜졌는지는 `event.target.checked`', '(event) => console.log(event.target.checked)', '켜고 끄기'];
/** What each kind of event tells the app, by the end of its name. The first match counts. */
const EVENTS = [
  [/ValueChange$/, '다른 값을 고르면', '고른 값(글자)', '(value) => console.log(value)', '고르기'],
  [/Change$/, '값이 바뀌면', '변경 이벤트. 값은 `event.target.value`', '(event) => console.log(event.target.value)', '입력하기'],
  [/Click$/, '누르면', '클릭 이벤트', "() => console.log('눌렀습니다')", '누르기'],
  [/Close$/, '닫으면', '없음', "() => console.log('닫았습니다')", '닫기'],
  [/Action$/, '`Action` 버튼을 누르면', '없음', "() => console.log('눌렀습니다')", '`Action` 누르기'],
  [/Confirm$/, '`Confirm` 버튼을 누르면', '없음', "() => console.log('확인했습니다')", '`Confirm` 누르기'],
];
/** component is the Figma name of the one that has the event. */
const eventKind = (name, component) => component === 'Checkbox/Default' ? CHECKED : EVENTS.find(([pattern]) => pattern.test(name)) ?? [null, '', '', '() => {}', '사용하기'];

const oneLine = (value) => String(value).replace(/\s+/g, ' ').trim();
/** Figma texts may contain what Markdown reads as formatting or as the end of a cell. */
const cell = (value) => oneLine(value).replace(/[\\`*_{}[\]<>|~]/g, '\\$&');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${' --- |'.repeat(head.length)}`, ...rows.map((row) => `| ${row.join(' | ')} |`), ''];

/** The rows of the layer panel. nameOf(id) is the name of a component. Repeated layers are counted, and an instance is not opened, because its component has its own page. */
function layerRows(node, nameOf, depth = 1) {
  const rows = [];
  const children = node.children ?? [];
  for (let index = 0, count; index < children.length; index += count) {
    const child = children[index];
    count = 1;
    while (children[index + count]?.name === child.name && children[index + count].type === child.type) count += 1;
    const source = child.type === 'INSTANCE' && nameOf(child.componentId);
    const note = [source && source !== child.name ? source : '', child.type === 'TEXT' && count === 1 ? oneLine(child.characters ?? '') : '', count > 1 ? `${count}개` : ''].filter(Boolean).join(' · ');
    rows.push({ depth, name: child.name, kind: KINDS[child.type] ?? 'shape', ...(note ? { note } : {}), ...(child.visible === false ? { hidden: true } : {}) });
    if (child.type !== 'INSTANCE') rows.push(...layerRows(child, nameOf, depth + 1));
  }
  return rows;
}

/** What the app can react to in the instances, by layer. An event without a name reaches nobody. */
const reactions = (inner) => inner.map(({ name, component, event, layer, handled }) => {
  const what = `${cell(layer ?? component)} ${eventKind(event, component)[4]}`;
  return `- ${name ? `**${what}**: 앱에서 동작을 연결할 수 있습니다.` : handled ? `**${what}**: Figma 프로토타입에 연결한 대로 컴포넌트 안에서 동작합니다.` : `**${what}**: 이름이 같은 레이어가 있어 연결할 수 없습니다. 레이어 이름을 영문으로 다르게 바꾸세요.`}`;
});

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
 * The page of a component in Storybook. summary goes above the previews and guide below them. Texts are lines of Markdown.
 * guide: layers for the panel, designer, and developer, which is folded.
 * events are the names of all callbacks and inner what convertNode says about those of components inside.
 * used: { name, id } of those components.
 */
export function componentDocs({ node, name, props = {}, events = [], inner = [], used = [], nameOf = () => null, importPath = null }) {
  const control = controlFor(node.name);
  const behavior = behaviorOf(node);
  const { summary, accepts, notes, code = [], extra, child } = control?.docs ?? behavior?.docs ?? (isButton(node.name) ? BUTTON : used.length ? COMPOSED : PLAIN);
  const from = new Map(inner.map((event) => [event.name, event.component]));
  const kindOf = (event) => eventKind(event, from.get(event) ?? node.name);
  // A control also reads these when they are hidden. Other hidden layers must not reach the public output.
  const shown = control ? { ...node, children: (node.children ?? []).filter((item) => item.visible !== false || ['Label', 'Options'].includes(item.name)).map(visibleTree) } : visibleTree(node);
  const texts = Object.values(props).flat().map(cell).filter(Boolean);
  return {
    summary,
    guide: {
      layers: [{ depth: 0, name: node.name, kind: 'component' }, ...layerRows(shown, nameOf)],
      designer: [
        ...(control || behavior ? ['직접 만들 때 필요한 레이어의 이름을 위와 똑같이 붙입니다.', ''] : []),
        ...notes.map((note) => `- ${note}`),
        ...(node.states?.length ? [`- ${node.states.map(({ state }) => `\`${STATES[state]}\``).join(', ')} 인스턴스의 모양이 상태별 색으로 들어 있습니다. 마우스를 올리거나 누르면 바로 바뀝니다.`] : []), '',
        ...(texts.length ? ['## 화면마다 바꿀 수 있는 글자', '', ...texts.map((value) => `- ${value}`), ''] : []),
        ...(used.length ? ['## 안에 있는 컴포넌트', '', ...used.map((item) => `- [${item.name}](?path=/docs/${item.id}--docs)`), ''] : []),
        ...(inner.length ? ['## 누르거나 입력하면', '', ...new Set(reactions(inner)), ''] : []),
      ],
      developer: [
        ...usage({ name, props, handlers: events.map((event) => `${event}={${kindOf(event)[3]}}`), importPath, extra, child }),
        '### 받는 값', '', '넘기지 않으면 Figma의 글자를 그대로 씁니다.', '',
        ...(Object.keys(props).length ? table(['이름', 'Figma의 기본값'], Object.entries(props).map(([prop, value]) => [`\`${prop}\``, cell(Array.isArray(value) ? value.join(', ') : value)])) : []),
        `그 밖에 받는 값: ${accepts}. 바깥 모양은 \`style\`과 \`className\`으로 바꿉니다.`, '',
        ...code.map((note) => `- ${note}`), '',
        ...(events.length ? ['### 이벤트', '', ...table(['이름', '언제', '받는 것', ...(inner.length ? ['어디서'] : [])],
          events.map((event) => [`\`${event}\``, kindOf(event)[1], kindOf(event)[2], ...(inner.length ? [from.has(event) ? cell(from.get(event)) : '이 컴포넌트'] : [])]))] : []),
      ],
    },
  };
}
