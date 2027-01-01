import { STATES } from '../source/states.mjs';
import { styleChanges } from './styles.mjs';

// A disabled button must not react to the pointer.
const SELECTORS = { hover: ':hover:not(:disabled)', click: ':active:not(:disabled)', disabled: ':disabled' };

/**
 * CSS for the states of a button, from how each one renders compared with the default.
 * original and states[].rendered are results of convertNode with the same name.
 */
export function stateRules(original, states) {
  const notes = [];
  const rules = states.map(({ state, node, rendered }) => {
    const label = `${STATES[state]} (${node.id})`;
    if (rendered.markup !== original.markup || rendered.rules.length !== original.rules.length) {
      throw new Error(`${label}: 레이어 구조가 메인 컴포넌트와 다릅니다. 상태마다 색, 테두리, 크기만 바꾸세요`);
    }
    if (JSON.stringify(rendered.props) !== JSON.stringify(original.props)) notes.push({ node: label, message: '글자가 메인 컴포넌트와 다릅니다. 메인 컴포넌트의 글자를 씁니다' });
    const root = original.rules[0].className;
    const blocks = original.rules.flatMap(({ className, style }, index) => {
      const changes = styleChanges(rendered.rules[index].style, style);
      if (!changes) throw new Error(`${label}: 메인 컴포넌트에 있는 모양을 없앨 수 없습니다. 속성은 그대로 두고 값만 바꾸세요`);
      if (state === 'disabled' && !index) changes.set('cursor', 'not-allowed');
      if (!changes.size) return [];
      return [`.${root}${SELECTORS[state]}${index ? ` .${className}` : ''} {\n${[...changes].map(([property, value]) => `  ${property}: ${value};`).join('\n')}\n}`];
    });
    const css = blocks.join('\n\n');
    // A touch screen keeps :hover after a tap.
    return state === 'hover' && css ? `@media (hover: hover) {\n${css.replace(/^(?=.)/gm, '  ')}\n}` : css;
  });
  return { css: rules.filter(Boolean).join('\n\n'), notes };
}
