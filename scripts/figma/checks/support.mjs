import { behaviorOf } from '../components/behaviors/index.mjs';
import { SHAPE_TYPES } from '../source/mappings.mjs';
import { visibleTree } from '../source/nodes.mjs';
import { hasFixedCss, isControl } from '../components/controls/index.mjs';
import { isButtonName } from '../render/react.mjs';
import { visiblePaints } from '../render/styles.mjs';

const PAINTS = { IMAGE: '이미지 채우기', VIDEO: '동영상 채우기', EMOJI: '이모지 채우기', PATTERN: '패턴 채우기' };
const paintName = (type) => PAINTS[type] ?? (type.startsWith('GRADIENT') ? '그라데이션' : null);

function unusedButton(node, behavior) {
  return behavior && !behavior.buttons.has(node.id) && isButtonName.test(node.name)
    ? [`눌러도 동작이 없습니다. 레이어 이름을 ${behavior.buttonNames.join('·')} 중 하나로 바꾸세요`] : [];
}

/** What the converter leaves out or simplifies in one layer. */
function layerWarnings(node, root, behavior) {
  const found = [];
  const fills = visiblePaints(node.fills);
  const strokes = visiblePaints(node.strokes);
  const shape = SHAPE_TYPES.includes(node.type);
  // An icon button is drawn as a sign such as ×, so its icon needs no warning.
  if (shape) return behavior?.drawsIcon(node) ? [] : ['아이콘·벡터는 아직 변환하지 않아 비어 보입니다'];
  for (const { type } of [...fills, ...strokes]) if (paintName(type)) found.push(`${paintName(type)}은(는) 아직 변환하지 않습니다`);
  if (fills.length > 1) found.push('채우기가 여러 겹이면 맨 위의 단색만 사용합니다');
  if (strokes.length && node.type === 'TEXT') found.push('글자 테두리는 변환하지 않습니다');
  else if (strokes.length > 1) found.push('테두리가 여러 겹이면 맨 위의 단색만 사용합니다');
  if (strokes.length && node.strokeDashes?.length) found.push('점선 테두리는 실선으로 나옵니다');
  for (const { type, visible } of node.effects ?? []) {
    if (visible === false) continue;
    if (!['DROP_SHADOW', 'INNER_SHADOW'].includes(type)) found.push('흐림·질감 효과는 변환하지 않습니다');
    else if (type === 'INNER_SHADOW' && node.type === 'TEXT') found.push('글자의 안쪽 그림자는 변환하지 않습니다');
    else if (node.type !== 'TEXT' && !fills.length) found.push('배경이 없는 레이어의 그림자는 내용이 아니라 사각형 모양으로 나옵니다');
  }
  if (node.layoutMode === 'GRID') found.push('그리드 레이아웃은 지금 위치에 고정됩니다');
  if (node.rotation && Math.abs(node.rotation) > 0.001) found.push('회전은 변환하지 않습니다');
  if (node.isMask) found.push('마스크는 변환하지 않습니다');
  if (node.type === 'TEXT') {
    if (node.characterStyleOverrides?.some(Boolean)) found.push('글자 일부에만 준 스타일은 변환하지 않습니다');
    if (node.style?.textTruncation === 'ENDING') found.push('말줄임(…)은 변환하지 않습니다');
    if (!['TOP', undefined].includes(node.style?.textAlignVertical) && [undefined, 'NONE'].includes(node.style?.textAutoResize)) found.push('글자의 세로 정렬은 변환하지 않습니다. Auto Layout으로 정렬하세요');
  }
  if (!root && node.type === 'INSTANCE') {
    if (isControl(node.name) || behaviorOf(node)) found.push('다른 컴포넌트 안에서는 모양만 나오고 동작하지 않습니다');
    else found.push(...unusedButton(node, behavior));
  }
  return found;
}

/** linked holds the IDs of instances that render their component, which has its own list.
 * List what a component's generated code does not show, as { node, message }. Controls with fixed CSS are not inspected. */
export function unsupported(node, linked = new Set()) {
  if (hasFixedCss(node.name)) return [];
  const behavior = behaviorOf(node);
  const found = [];
  function visit(current, root) {
    // Only the first day of each kind is a template; the dates are calculated.
    if (behavior?.calendar?.cells.includes(current) && !behavior.calendar.templates.has(current.id)) return;
    for (const message of new Set(linked.has(current.id) ? unusedButton(current, behavior) : layerWarnings(current, root, behavior))) found.push({ node: `${current.name} (${current.id})`, message });
    if (!linked.has(current.id)) for (const child of current.children ?? []) visit(child, false);
  }
  visit(visibleTree(node), true);
  return found;
}
