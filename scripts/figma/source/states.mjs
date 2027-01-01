/** Names of the instances that show a state of their component. Later ones win in CSS, so the order matters. */
export const STATES = Object.freeze({ hover: 'Hover', click: 'Click', disabled: 'Disabled' });

const SET = '컴포넌트 세트는 변환하지 않습니다. 메인 컴포넌트를 하나 만들고, 상태는 그 인스턴스를 옆에 놓아 이름을 Hover, Click, Disabled로 바꾸세요';
const isHidden = (node) => node.visible === false;

/**
 * Move every instance named after a state, such as Hover, from the canvas into the states of its component.
 * Inside a component or an instance such a name means nothing. problem is why a component cannot be converted.
 */
export function collectStates(document) {
  const components = new Set();
  const found = new Map();
  const find = (node) => {
    if (node.type === 'COMPONENT') components.add(node.id);
    node.children?.forEach(find);
  };
  const take = (node) => {
    if (node.type === 'COMPONENT_SET') return { ...node, children: (node.children ?? []).map((child) => ({ ...child, problem: SET })) };
    if (!node.children || ['COMPONENT', 'INSTANCE'].includes(node.type)) return node;
    return { ...node, children: node.children.flatMap((child) => {
      const state = child.name?.trim().toLowerCase();
      if (child.type !== 'INSTANCE' || isHidden(child) || !Object.hasOwn(STATES, state) || !components.has(child.componentId)) return [take(child)];
      found.set(child.componentId, [...(found.get(child.componentId) ?? []), { state, node: child }]);
      return [];
    }) };
  };
  const attach = (node) => {
    const states = node.type === 'COMPONENT' && found.get(node.id);
    if (!states) return node.children ? { ...node, children: node.children.map(attach) } : node;
    const order = Object.keys(STATES);
    const twice = order.flatMap((state) => {
      const same = states.filter((item) => item.state === state).map((item) => item.node.id);
      return same.length > 1 ? [`${STATES[state]} 인스턴스가 ${same.length}개입니다(${same.join(', ')}). 하나만 남기세요`] : [];
    });
    return {
      ...node,
      states: states.map(({ state, node: instance }) => ({ state, node: { ...instance, name: node.name } })).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state)),
      ...(twice.length ? { problem: twice.join('. ') } : {}),
    };
  };
  find(document);
  return attach(take(document));
}

/** A component and its states, for checks that look at every layer. */
export const withStates = (node) => [node, ...(node.states ?? []).map((item) => item.node)];
