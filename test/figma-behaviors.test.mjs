import test from 'node:test';
import assert from 'node:assert/strict';
import { componentEvents, storySource } from '../scripts/figma/output/stories.mjs';
import { convertNode } from '../scripts/figma/render/react.mjs';
import { unsupported } from '../scripts/figma/checks/support.mjs';
import { banner, calendar, dialog, frame, snackbar, solid, text, tooltip } from './fixtures/behaviors.mjs';

const without = (node, name) => ({ ...node, children: node.children.filter((child) => child.name !== name) });

test('a snackbar closes itself and gives its buttons callbacks', () => {
  const { tsx, css, props } = convertNode(snackbar());
  assert.deepEqual(props, { children: '저장했습니다', actionText: '실행 취소', closeLabel: '닫기' });
  assert.match(tsx, /role="status"/);
  assert.match(tsx, /setTimeout\(\(\) => latest\.current\(\), duration\)/);
  assert.match(tsx, /<button [^>]*onClick=\{\(\) => onAction\?\.\(\)\}>\{actionText\}<\/button>/);
  assert.match(tsx, /aria-label=\{closeLabel\} onClick=\{close\}/);
  assert.match(css, /position: fixed;/);
  assert.match(css, /width: max-content;/);
  assert.match(css, /box-shadow: 0px 4px 12px 2px rgba\(0, 0, 0, 0\.25\);/);
  assert.deepEqual(componentEvents(snackbar()), ['onClose', 'onAction']);
  // Only the message is required, and any name that starts with Snackbar/ works.
  assert.doesNotThrow(() => convertNode({ ...without(without(snackbar(), 'Action'), 'Close'), name: 'Snackbar/Error' }));
  assert.throws(() => convertNode(without(snackbar(), 'Message')), /Snackbar\/Default \(80:1\): a text layer named Message is required/);
});

test('a dialog is modal and controlled by open', () => {
  const { tsx, css, props } = convertNode(dialog());
  assert.deepEqual(Object.keys(props).sort(), ['body', 'cancelText', 'confirmText', 'title']);
  assert.match(tsx, /<dialog aria-labelledby=\{titleId\}/);
  assert.match(tsx, /dialog\.showModal\(\)/);
  assert.match(tsx, /id=\{titleId\}>\{title\}/);
  assert.doesNotMatch(css, /position: relative;/);
  assert.match(css, /dialog-default \{\n  border: 0;/);
  assert.match(css, /:not\(\[open\]\) \{\n  display: none;/);
  assert.deepEqual(componentEvents(dialog()), ['onClose', 'onConfirm']);
  assert.throws(() => convertNode(without(dialog(), 'Title')), /text layer named Title is required/);
});

test('a banner needs a close button and a tooltip needs its text', () => {
  assert.match(convertNode(banner()).tsx, /if \(!open\) return null;/);
  assert.throws(() => convertNode(without(banner(), 'Close')), /a Close layer is required/);
  assert.match(convertNode(tooltip()).tsx, /role="tooltip" id=\{id\}/);
  assert.deepEqual(componentEvents(tooltip()), []);
  assert.throws(() => convertNode(without(tooltip(), 'Text')), /text layer named Text is required/);
});

test('a calendar takes its look from Figma and calculates the dates', () => {
  const { tsx, css, props } = convertNode(calendar());
  assert.deepEqual(props, { previousLabel: '이전 달', nextLabel: '다음 달' });
  assert.match(tsx, /locale = 'ko-KR'/);
  assert.match(tsx, /first\.getDay\(\) - 0 \+ 7/);
  assert.doesNotMatch(tsx, /2026년 1월/);
  assert.match(css, /grid-template-columns: repeat\(7, 36px\);\n  grid-auto-rows: 36px;\n  gap: 4px 4px;/);
  assert.match(css, /-day\[aria-pressed="true"\] \{\n  background-color: #2463EB;\n  color: #FFFFFF;\n\}/);
  assert.doesNotMatch(css.slice(0, css.indexOf('}')), /height: 340px/);
  assert.deepEqual(componentEvents(calendar()), ['onValueChange']);
  assert.deepEqual(unsupported(calendar()), []);
});

test('a calendar can start on Monday and rejects missing parts', () => {
  const monday = calendar();
  const weekdays = monday.children[1].children;
  weekdays.push(weekdays.shift());
  assert.match(convertNode(monday).tsx, /first\.getDay\(\) - 1 \+ 7/);
  weekdays.pop();
  assert.throws(() => convertNode(monday), /Weekdays must contain 7 text layers/);
  const empty = calendar();
  empty.children[2].children = [];
  assert.throws(() => convertNode(empty), /Days must contain a Day layer/);
  assert.throws(() => convertNode(without(calendar(), 'Header')), /a Previous layer is required/);
});

test('prototype links on a named behavior are ignored', () => {
  const node = banner();
  node.children[1].interactions = [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', navigation: 'CLOSE' }] }];
  assert.equal(convertNode(node).tsx, convertNode(banner()).tsx);
});

test('stories open, close, and check each behavior', () => {
  const story = (node, name) => storySource({ entries: [{ node, name }], page: { id: '0:1', name: 'Feedback' }, projectName: 'Sample', fileKey: 'file123' });
  assert.match(story(snackbar(), 'SnackbarDefault'), /export const AutoClose: Story/);
  assert.match(story(dialog(), 'DialogDefault'), /onConfirm: fn\(\)[^]*열어 보기[^]*name: "취소"/);
  assert.match(story(tooltip(), 'TooltipDefault'), /toHaveAttribute\('aria-describedby'/);
});

const card = (children, rest) => frame('90:1', 'Card', children, { type: 'COMPONENT', fills: [solid(1, 1, 1)], ...rest });
const label = (rest) => text('90:2', 'Title', '제목', rest);

test('hidden layers never reach the output', () => {
  const note = text('90:3', 'Note', '내부 메모', { visible: false });
  const { tsx, css, props } = convertNode(card([label(), note]));
  assert.doesNotMatch(tsx + css, /내부 메모/);
  assert.deepEqual(props, { title: '제목' });
});

test('converts strokes, shadows, opacity, corners, alignment, and sizing', () => {
  const css = (rest, child) => convertNode(card([label(child)], rest), new Map([['VariableID:1:1', 'var(--x)']])).css;
  const stroke = { strokes: [{ ...solid(1, 0, 0), boundVariables: { color: { id: 'VariableID:1:1' } } }], strokeWeight: 2 };
  assert.match(css({ ...stroke, strokesIncludedInLayout: true }), /border-width: 2px;\n  border-style: solid;\n  border-color: var\(--x\);/);
  assert.match(css({ ...stroke, strokeAlign: 'INSIDE' }), /box-shadow: inset 0 0 0 2px var\(--x\);/);
  assert.match(css({ ...stroke, strokeAlign: 'OUTSIDE' }), /box-shadow: 0 0 0 2px var\(--x\);/);
  assert.match(css({ ...stroke, individualStrokeWeights: { top: 0, right: 0, bottom: 1, left: 0 } }), /box-shadow: inset 0px -1px 0 0 var\(--x\);/);
  assert.match(css({ opacity: 0.5 }), /opacity: 0\.5;/);
  assert.match(css({ rectangleCornerRadii: [8, 4, 0, 2] }), /border-radius: 8px 4px 0px 2px;/);
  assert.match(css({ fills: [{ ...solid(1, 0, 0), opacity: 0.4, boundVariables: { color: { id: 'VariableID:1:1' } } }] }), /color-mix\(in srgb, var\(--x\) 40%, transparent\)/);
  assert.match(css({}, { style: { textAlignHorizontal: 'CENTER', textCase: 'UPPER' } }), /text-transform: uppercase;\n  text-align: center;/);
  assert.match(css({}, { layoutSizingHorizontal: 'FILL' }), /flex: 1 1 0;\n  min-width: 0;/);
  assert.match(css({}), /width: fit-content;/);
  assert.match(css({ layoutSizingHorizontal: 'FIXED' }), /width: 320px;/);
});

test('reports what it cannot draw instead of dropping it silently', () => {
  const icon = { id: '90:4', name: 'Icon', type: 'VECTOR', absoluteBoundingBox: { x: 0, y: 0, width: 10, height: 10 }, fills: [solid(1, 0, 0)] };
  const found = unsupported(card([label(), icon, { ...icon, id: '90:5', visible: false }], { fills: [{ type: 'IMAGE' }, { type: 'GRADIENT_LINEAR', visible: false }] }));
  assert.deepEqual(found.map(({ node }) => node), ['Card (90:1)', 'Icon (90:4)']);
  assert.match(found[0].message, /이미지/);
  assert.doesNotMatch(convertNode(card([icon])).css, /#FF0000/);
  assert.deepEqual(unsupported(snackbar()), []);
  const extra = dialog();
  extra.children[2].children.push({ ...extra.children[2].children[0], id: '82:9', name: 'Button/Primary' });
  assert.match(unsupported(extra)[0].message, /Close·Cancel·Confirm/);
});
