import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitize } from 'storybook/internal/csf';
import { componentDocs } from '../scripts/figma/output/docs.mjs';
import { storyId, storySource } from '../scripts/figma/output/stories.mjs';
import { convertNode } from '../scripts/figma/render/react.mjs';
import { calendar, composed, frame, text } from './fixtures/behaviors.mjs';

const [button, input, chat] = composed();
const page = { id: '0:1', name: 'Page 1' };
const guideOf = (docs) => docs.guide.join('\n');

test('explains the layers, props, and events of a component', () => {
  const { props } = convertNode(input);
  const guide = guideOf(componentDocs({ node: input, name: 'TextInputDefault', props, events: ['onChange'], importPath: '@sprout-woof/design-system/Shop/Forms' }));
  assert.match(guide, /TextInput\/Default\n├─ Label \(글자, "이름"\)\n└─ Field \(프레임\)\n   └─ Placeholder/);
  assert.match(guide, /import \{ TextInputDefault \} from '@sprout-woof\/design-system\/Shop\/Forms';/);
  assert.match(guide, /\| `placeholder` \| 입력하세요 \|/);
  assert.match(guide, /onChange=\{\(event\) => console\.log\(event\.target\.value\)\}/);
});

test('says which component inside an event comes from, and links to it', () => {
  const inner = [{ name: 'onSendButtonClick', component: 'Button/Primary', event: 'onClick' }, { name: 'onCheckboxChange', component: 'Checkbox/Default', event: 'onChange' }];
  const node = structuredClone(chat);
  node.children[1].name = 'SendButton';
  const guide = guideOf(componentDocs({ node, name: 'ChatInputDefault', events: inner.map(({ name }) => name), inner, used: [{ name: 'Button/Primary', id: 'shop-forms-button-primary' }], nameOf: (id) => id === button.id ? button.name : null }));
  assert.match(guide, /\[Button\/Primary\]\(\?path=\/docs\/shop-forms-button-primary--docs\)/);
  assert.match(guide, /SendButton \(Button\/Primary의 인스턴스\)/);
  assert.match(guide, /`onSendButtonClick` \| 누르면 \| 클릭 이벤트 \| Button\/Primary/);
  assert.match(guide, /`onCheckboxChange` \| 켜거나 끄면/);
});

test('keeps hidden notes and Markdown in Figma texts out of the page', () => {
  const node = frame('9:1', 'Card/Default', [text('9:2', 'Note', '내부 메모', { visible: false }), text('9:3', 'Title', 'a | *b* <i>')], { type: 'COMPONENT' });
  const guide = guideOf(componentDocs({ node, name: 'CardDefault', props: { title: 'a | *b* <i>' } }));
  assert.doesNotMatch(guide, /내부 메모/);
  assert.ok(guide.includes('| `title` | a \\| \\*b\\* \\<i\\> |'));
  const control = structuredClone(input);
  control.children.push(text('9:4', 'Memo', '내부 메모', { visible: false }));
  assert.doesNotMatch(guideOf(componentDocs({ node: control, name: 'TextInputDefault' })), /내부 메모/);
});

test('every kind of component has a page, and its story carries it', () => {
  const node = calendar();
  const story = storySource({ entries: [{ name: 'CalendarDefault', node }], page, projectName: 'Shop', fileKey: 'file123' });
  assert.match(story, /guide: \[/);
  assert.match(story, /날짜 하나를 고르는 한 달 달력입니다\./);
});

test('links use the IDs that Storybook gives', () => {
  for (const projectName of ['test', '풀멍', "Woof's (New) App"]) {
    const story = { node: button, page, projectName };
    assert.equal(storyId(story), sanitize(`${projectName}/Page 1/Button/Primary`));
  }
});

test('the texts of a component can be changed in Controls', () => {
  const { props } = convertNode(input);
  const story = storySource({ entries: [{ name: 'TextInputDefault', node: input, props }], page, projectName: 'Shop', fileKey: 'file123' });
  assert.match(story, /args: \{ label: "이름", placeholder: "입력하세요" \},\n  argTypes: \{ label: \{ control: 'text' \}, placeholder: \{ control: 'text' \} \},/);
});
