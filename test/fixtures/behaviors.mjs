// Figma API nodes for the components whose name sets their behavior.
const color = (r, g, b, a = 1) => ({ r, g, b, a });
export const solid = (...rgb) => ({ type: 'SOLID', color: color(...rgb) });
const box = (x, y, width, height) => ({ absoluteBoundingBox: { x, y, width, height } });
export const text = (id, name, characters, rest = {}) => ({
  id, name, type: 'TEXT', characters, ...box(16, 12, 120, 20), fills: [solid(1, 1, 1)], layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
  style: { fontFamily: 'Inter', fontSize: 14, fontWeight: 500, lineHeightPx: 20, textAlignHorizontal: 'LEFT', textAlignVertical: 'TOP', letterSpacing: 0 }, ...rest,
});
export const frame = (id, name, children, rest = {}) => ({
  id, name, type: 'FRAME', children, ...box(0, 0, 320, 44), layoutMode: 'HORIZONTAL', itemSpacing: 12, paddingLeft: 16, paddingRight: 16, paddingTop: 12, paddingBottom: 12,
  counterAxisAlignItems: 'CENTER', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', ...rest,
});
const component = (id, name, children, rest) => frame(id, name, children, { type: 'COMPONENT', fills: [solid(0.1, 0.1, 0.1)], cornerRadius: 8, ...rest });
const closeIcon = (id) => frame(id, 'Close', [{ id: `${id}1`, name: 'Vector', type: 'VECTOR', ...box(4, 4, 12, 12), strokes: [solid(1, 1, 1)], strokeWeight: 2 }],
  { ...box(280, 12, 20, 20), layoutMode: 'NONE', layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED' });
const button = (id, name, label) => frame(id, name, [text(`${id}1`, 'Label', label)], { type: 'INSTANCE', componentId: '2:5', fills: [solid(0.14, 0.39, 0.92)], cornerRadius: 6 });
const shadow = { type: 'DROP_SHADOW', visible: true, radius: 12, spread: 2, offset: { x: 0, y: 4 }, color: color(0, 0, 0, 0.25) };

export const snackbar = () => component('80:1', 'Snackbar/Default', [text('80:2', 'Message', '저장했습니다'), text('80:3', 'Action', '실행 취소'), closeIcon('80:4')], { effects: [shadow] });
export const banner = () => component('81:1', 'Banner/Default', [text('81:2', 'Title', '점검 안내'), closeIcon('81:3')], { ...box(0, 0, 480, 44), layoutSizingHorizontal: 'FIXED' });
export const dialog = () => component('82:1', 'Dialog/Default', [
  text('82:2', 'Title', '삭제할까요?', { fills: [solid(0, 0, 0)] }),
  text('82:3', 'Body', '되돌릴 수 없습니다.', { fills: [solid(0, 0, 0)] }),
  frame('82:4', 'Actions', [{ ...button('82:5', 'Cancel', '취소'), fills: [solid(0.45, 0.45, 0.45)] }, button('82:6', 'Confirm', '삭제')], { layoutSizingHorizontal: 'FILL', primaryAxisAlignItems: 'MAX' }),
], { ...box(0, 0, 360, 160), layoutMode: 'VERTICAL', counterAxisAlignItems: 'MIN', layoutSizingHorizontal: 'FIXED', fills: [solid(1, 1, 1)] });
export const tooltip = () => component('83:1', 'Tooltip/Default', [text('83:2', 'Text', '배송비가 포함된 가격입니다')]);
const cell = (id, name, label, column, row, rest = {}, color = solid(0.1, 0.1, 0.1)) => frame(id, name, [text(`${id}1`, 'Label', label, { fills: [color] })], {
  ...box(16 + column * 40, 96 + row * 40, 36, 36), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', primaryAxisAlignItems: 'CENTER', cornerRadius: 18, paddingLeft: 0, paddingRight: 0, ...rest,
});
const arrow = (id, name, sign) => frame(id, name, [text(`${id}1`, 'Label', sign, { fills: [solid(0.1, 0.1, 0.1)] })], { ...box(0, 0, 32, 32), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED' });
/** Drawn like a designer would: a header, seven weekdays, and one week that shows each state. */
export const calendar = () => component('85:1', 'Calendar/Default', [
  frame('85:2', 'Header', [arrow('85:3', 'Previous', '<'), text('85:4', 'Title', '2026년 1월', { fills: [solid(0.1, 0.1, 0.1)] }), arrow('85:5', 'Next', '>')], { primaryAxisAlignItems: 'SPACE_BETWEEN', layoutSizingHorizontal: 'FILL', paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 }),
  frame('85:6', 'Weekdays', ['일', '월', '화', '수', '목', '금', '토'].map((day, index) => text(`85:7${index}`, day, day, { ...box(16 + index * 40, 60, 36, 20), layoutSizingHorizontal: 'FIXED', fills: [index ? solid(0.4, 0.4, 0.4) : solid(0.86, 0.15, 0.15)], style: { fontFamily: 'Inter', fontSize: 12, textAlignHorizontal: 'CENTER' } })), { itemSpacing: 4, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 }),
  frame('85:8', 'Days', [
    cell('85:10', 'Day/Outside', '28', 0, 0, {}, solid(0.7, 0.7, 0.7)), cell('85:11', 'Day/Default', '29', 1, 0), cell('85:12', 'Day/Default', '30', 2, 0),
    cell('85:13', 'Day/Today', '31', 3, 0, { strokes: [solid(0.14, 0.39, 0.92)], strokeWeight: 1, strokeAlign: 'INSIDE' }),
    cell('85:14', 'Day/Selected', '1', 4, 0, { fills: [solid(0.14, 0.39, 0.92)] }, solid(1, 1, 1)), cell('85:15', 'Day/Default', '2', 5, 0), cell('85:16', 'Day/Default', '3', 6, 0),
    cell('85:17', 'Day/Default', '4', 0, 1),
  ], { itemSpacing: 4, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 }),
], { ...box(0, 0, 308, 340), layoutMode: 'VERTICAL', layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', paddingTop: 16, paddingBottom: 16, fills: [solid(1, 1, 1)], strokes: [solid(0.85, 0.85, 0.85)], strokeWeight: 1, strokeAlign: 'INSIDE' });
/** A chat input made of instances of two others. Its input hides the label and has a rounder field. */
export const composed = () => {
  const dark = [solid(0.12, 0.16, 0.22)];
  const field = (prefix, placeholder, rest = {}) => frame(`${prefix}87:3`, 'Field', [text(`${prefix}87:4`, 'Placeholder', placeholder, { fills: [solid(0.4, 0.45, 0.54)] })],
    { fills: [solid(1, 1, 1)], strokes: [solid(0.58, 0.64, 0.72)], strokeWeight: 1, strokeAlign: 'INSIDE', cornerRadius: 8, layoutSizingHorizontal: 'FILL', ...rest });
  const primary = component('86:1', 'Button/Primary', [text('86:2', 'Label', 'Button')]);
  const input = component('87:1', 'TextInput/Default', [text('87:2', 'Label', '이름', { fills: dark }), field('', '입력하세요')],
    { fills: [], layoutMode: 'VERTICAL', counterAxisAlignItems: 'MIN', layoutSizingHorizontal: 'FIXED', paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 });
  return [primary, input, component('88:1', 'ChatInput/Default', [
    { ...input, id: '88:2', type: 'INSTANCE', componentId: '87:1', layoutSizingHorizontal: 'FILL', children: [text('I88:2;87:2', 'Label', '메시지', { fills: dark, visible: false }), field('I88:2;', '메시지 입력', { cornerRadius: 22 })] },
    { ...primary, id: '88:3', type: 'INSTANCE', componentId: '86:1', fills: [solid(0.14, 0.39, 0.92)], children: [text('I88:3;86:2', 'Label', '보내기')] },
  ], { ...box(0, 0, 480, 88), layoutSizingHorizontal: 'FIXED', fills: [solid(1, 1, 1)] })];
};
export const pageOf = (children, id = '0:1', name = 'Feedback') => ({ id, name, type: 'CANVAS', children });
const look = (fill, label, stroke) => ({ fills: fill ? [fill] : [], strokes: stroke ? [stroke] : [], strokeWeight: 1, strokeAlign: 'INSIDE', label });
/** A button and its state instances on the canvas. looks: [state or null for the main component, background, label color, border]. IDs are <prefix>:<index + 1>. */
export const buttonWithStates = (prefix, name, looks) => looks.map(([state, ...colors], index) => {
  const { label, ...rest } = look(...colors);
  const id = `${prefix}:${index + 1}`;
  return component(id, state ?? name, [text(state ? `I${id};${prefix}:9` : `${prefix}:9`, 'Label', '버튼 라벨', { fills: [label] })], { ...rest, ...(state ? { type: 'INSTANCE', componentId: `${prefix}:1` } : {}) });
});
const green = solid(0.3, 0.82, 0.3);
const white = solid(1, 1, 1);
const faded = solid(0.78, 0.95, 0.78);
export const buttonStates = () => [
  ...buttonWithStates('90', 'Button/Green', [[null, green, white], ['Disabled', solid(0.94, 0.98, 0.94), solid(0.6, 0.6, 0.6)], ['Click', solid(0.06, 0.25, 0.06), white], ['Hover', solid(0.15, 0.58, 0.15), white]]),
  ...buttonWithStates('91', 'Button/Outline', [[null, white, green, green], ['Disabled', null, faded, faded]]),
];
