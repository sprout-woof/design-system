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
  frame('82:4', 'Actions', [button('82:5', 'Cancel', '취소'), button('82:6', 'Confirm', '삭제')], { layoutSizingHorizontal: 'FILL', primaryAxisAlignItems: 'MAX' }),
], { ...box(0, 0, 360, 160), layoutMode: 'VERTICAL', counterAxisAlignItems: 'MIN', layoutSizingHorizontal: 'FIXED', fills: [solid(1, 1, 1)] });
export const tooltip = () => component('83:1', 'Tooltip/Default', [text('83:2', 'Text', '배송비가 포함된 가격입니다')]);
export const pageOf = (children, id = '0:1', name = 'Feedback') => ({ id, name, type: 'CANVAS', children });
