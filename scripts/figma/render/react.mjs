import { reactName } from '../source/names.mjs';
import { ROOT_NODE_TYPES } from '../source/mappings.mjs';
import { validateLayout } from '../checks/layout.mjs';
import { styleFor } from './styles.mjs';
import { convertSemantic } from '../components/controls/index.mjs';
import { visibilityInteractions } from './interactions.mjs';
import { behaviorCode, behaviorOf, ICON_LABELS, iconPaint, isOverlay } from '../components/behaviors/index.mjs';
import { calendarRules, dayRadius, daysJsx } from '../components/behaviors/calendar.mjs';
import { visibleTree } from '../source/nodes.mjs';
import { paintColor } from '../source/tokens.mjs';
import { stateRules } from './states.mjs';

function cssName(name) {
  return `figma-${name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

export const isButtonName = /^Button(?:$|\/|[A-Z])/;
// Names that the generated code imports from React.
const REACT_NAMES = ['ComponentProps', 'ReactNode', 'KeyboardEvent'];

// Text styles that a label inherits when they are set on its button.
const INHERITED = /^(?:color|font(?:-[a-z]+)?|line-height|letter-spacing|text-transform|white-space):/;
// Names that a text layer cannot use as a prop, because React, HTML, or the generated code already uses them.
const RESERVED = new Set(['key', 'ref', 'open', 'close', 'duration', 'placement', 'paused', 'latest', 'root', 'titleId', 'pressOutside', ...ICON_LABELS, 'children', 'className', 'style', 'id', 'props', 'visibility', 'setVisibility', 'current', 'event',
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static', 'await', 'implements', 'interface', 'package', 'private', 'protected', 'public', 'undefined', 'arguments', 'eval']);

const containsNode = (node, id) => node.id === id || (node.children ?? []).some((child) => containsNode(child, id));
const texts = (node) => node.type === 'TEXT' ? [node] : (node.children ?? []).flatMap(texts);

// Stands in the JSX for an event attribute. Figma texts are written as JSON, so they never contain it.
const eventMark = (index) => `\0${index}\0`;

/** SendButton for a layer named SendButton, Send Button, or send-button, and null for one that is no name in code. */
function eventOwner(name) {
  const joined = name.split(/[/ _-]+/).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join('');
  return /^[A-Z][A-Za-z0-9]*$/.test(joined) ? joined : null;
}

/**
 * Name the prop that passes on each event: the kind of component and the event, such as onButtonClick.
 * Components of the same kind are told apart by their layer names. An order would change when a layer moves.
 */
function nameEvents(events, taken) {
  const propOf = (name, { event }) => eventOwner(name) && `on${eventOwner(name)}${event.slice(2)}`;
  const count = (name) => events.filter((event) => event.name === name).length;
  for (const event of events) event.name = propOf(event.component.split('/')[0], event);
  const shared = events.filter(({ name }) => !name || count(name) > 1);
  for (const event of shared) event.name = propOf(event.layer.name, event);
  const unclear = events.filter(({ name }) => !name || count(name) > 1 || taken.has(name));
  for (const event of unclear) event.name = null;
}

/** Map text layers to props. A button's only label is its children; otherwise a layer's own unique name is the prop. */
function textProps(node, button, fixed = new Map()) {
  const layers = texts(node).filter(({ id }) => !fixed.has(id));
  if (button) return layers.length === 1 ? new Map([[layers[0], 'children']]) : new Map();
  const named = layers.map((layer) => {
    // Figma names an unnamed text layer after its content, which would rename the prop with every text edit.
    if (layer.name === layer.characters || !/^[A-Za-z][A-Za-z0-9]*(?:[ _-]+[A-Za-z0-9]+)*$/.test(layer.name)) return [layer, null];
    const name = layer.name.split(/[ _-]+/).map((word, index) => (index ? word[0].toUpperCase() : word[0].toLowerCase()) + word.slice(1)).join('');
    return [layer, RESERVED.has(name) || /^on[A-Z]/.test(name) ? null : name];
  });
  const taken = new Set(fixed.values());
  return new Map([
    ...texts(node).filter(({ id }) => fixed.has(id)).map((layer) => [layer, fixed.get(layer.id)]),
    ...named.filter(([, name]) => name && !taken.has(name) && named.filter(([, other]) => other === name).length === 1),
  ]);
}

function escapeText(value) {
  return `{${JSON.stringify(value ?? '')}}`;
}

/**
 * Convert one node. Besides the files it returns what an instance may change through props:
 * props (Figma texts), style (declarations of the root element), and fixed (everything else).
 * With a library, instances inside the node render their component. uses holds the IDs of those components, linked the IDs
 * of those instances, and notes what to tell the designer about the instances, as { node, message }.
 * markup and rules are what the states of a component are compared by.
 * events lists what the user can do in those instances, in layer order: { name: the prop that passes it on or null when no
 * name tells it apart, component: Figma name, event: the prop of that component,
 * layer: name of the instance, handled: whether a click also acts inside }.
 */
export function convertNode(figmaNode, variables = new Map(), strictLayout = false, fileKey = null, outputName = null, library = null) {
  if (!figmaNode || !ROOT_NODE_TYPES.includes(figmaNode.type)) throw new Error('Select a Figma component or frame');
  if (figmaNode.problem) throw new Error(`${figmaNode.name} (${figmaNode.id}): ${figmaNode.problem}`);
  if (figmaNode.states?.length && !isButtonName.test(figmaNode.name)) throw new Error(`${figmaNode.name} (${figmaNode.id}): Hover·Click·Disabled 인스턴스는 아직 이름이 Button으로 시작하는 컴포넌트만 지원합니다`);
  if (strictLayout) validateLayout(figmaNode, variables);
  const semantic = convertSemantic(figmaNode, fileKey, variables);
  // Select/Native keeps its options in a hidden layer; every other component shows only what Figma shows.
  const node = semantic ? figmaNode : visibleTree(figmaNode);
  const name = outputName ?? reactName(node.name) + (node.type === 'INSTANCE' ? `Instance${node.id.replace(/[^A-Za-z0-9]/g, '')}` : '');
  const behavior = semantic ? null : behaviorOf(node);
  // A name that sets the behavior replaces prototype interactions.
  const { targets, clicks } = behavior ? { targets: new Map(), clicks: new Map() } : visibilityInteractions(node);
  if (semantic) {
    if (targets.size || clicks.size) {
      throw new Error(`${node.name} (${node.id}): prototype actions and variable-bound visibility are not supported by semantic conversion`);
    }
    if (name === semantic.name) return semantic;
    let tsx = semantic.tsx.replaceAll(new RegExp(`\\b${semantic.name}(?=Props\\b|\\.css|\\()`, 'g'), name);
    let css = semantic.css;
    if (node.type === 'INSTANCE' && !outputName) {
      const className = css.match(/\.([a-z0-9-]+)\s*\{/)?.[1];
      if (!className) throw new Error(`${node.name} (${node.id}): semantic CSS class is missing`);
      const scoped = `${className}-instance${node.id.replace(/[^A-Za-z0-9]/g, '')}`;
      tsx = tsx.replace(/className=(\{?)"([^"]+)"/g, (match, brace, value) => value.startsWith(className) ? `className=${brace}"${value.replace(className, scoped)}"` : match);
      css = css.replaceAll(`.${className}`, `.${scoped}`);
    }
    return { ...semantic, name, tsx, css };
  }
  const base = cssName(name);
  const code = behavior && behaviorCode(behavior, base);
  const rootButton = isButtonName.test(node.name) || clicks.has(node.id);
  // The month and the dates are calculated, so a calendar takes no texts except those of its buttons.
  const labels = behavior?.calendar
    ? new Map(texts(node).filter(({ id }) => behavior.texts.has(id)).map((layer) => [layer, behavior.texts.get(layer.id)]))
    : textProps(node, rootButton, behavior?.texts);
  const inheritedLabel = rootButton && labels.size === 1 && node.children?.includes([...labels.keys()][0]) ? [...labels.keys()][0] : null;
  const rules = [];
  let stateCss = '';
  let serial = 0;
  const stringProps = new Set();
  const imports = new Map();
  const linked = new Set();
  const notes = [];
  const events = [];
  // Select/Native reads a hidden layer, so its instances need the layers that are not drawn too.
  const sources = new Map();
  const collect = (layer) => { sources.set(layer.id, layer); layer.children?.forEach(collect); };
  if (library) collect(figmaNode);

  /** Components on different pages may share a name. */
  function importName(component) {
    if (!imports.has(component.id)) {
      const taken = new Set([name, ...REACT_NAMES, ...[...imports.values()].map(({ local }) => local)]);
      let local = component.name;
      for (let index = 2; taken.has(local); index += 1) local = `${component.name}${index}`;
      imports.set(component.id, { ...component, local });
    }
    return imports.get(component.id).local;
  }

  /** The component that can stand for an instance, or null when its layers must be copied. */
  function referenceTo(current, parent) {
    // A calendar calculates its layers, and a tooltip allows only text elements.
    if (!library?.has(current.componentId) || behavior?.calendar || code?.element === 'span') return null;
    const role = behavior?.buttons.get(current.id);
    if (role?.icon || isOverlay(current.name)) return null;
    const needsLayers = (layer) => behavior?.buttons.has(layer.id) || (code?.titled && behavior.texts.get(layer.id) === code.titled) || layer.children?.some(needsLayers);
    const component = current.children?.some(needsLayers) ? null : library.reference(sources.get(current.id), parent);
    const pressed = role || clicks.has(current.id);
    const usable = component && (!pressed || component.button) && !(component.behavior && current.boundVariables?.visible);
    if (usable) return component;
    notes.push({ node: `${current.name} (${current.id})`, message: `원본 컴포넌트가 받는 값으로 나타낼 수 없어 모양을 복사했습니다${isButtonName.test(library.node(current.componentId).name) ? '' : '. 원본의 동작은 포함되지 않습니다'}` });
    return null;
  }

  function referenceJsx(component, current, attributes) {
    linked.add(current.id);
    const { style, ...values } = component.props;
    const passed = new Map(Object.entries(values).map(([prop, value]) => [prop, JSON.stringify(value)]));
    for (const layer of texts(current)) {
      const own = labels.get(layer);
      const prop = component.labels.get(layer.id);
      if (!own) continue;
      if (!prop) {
        labels.delete(layer);
        continue;
      }
      passed.set(prop, own);
      if (component.stringProps.has(prop)) stringProps.add(own);
    }
    const content = passed.get('children');
    passed.delete('children');
    if (style) passed.set('style', JSON.stringify(style));
    const tag = importName(component);
    const props = [...passed].map(([prop, value]) => ` ${prop}={${value}}`).join('');
    return content ? `<${tag}${props}${attributes}>{${content}}</${tag}>` : `<${tag}${props}${attributes} />`;
  }

  /** Pass on what the user does in an instance. The attribute is added at the end, because its name depends on the other instances. */
  function passOn(current, component, change) {
    const figmaName = component?.figmaName ?? library.node(current.componentId)?.name ?? current.name;
    return (component?.events ?? ['onClick']).map((event) => {
      const type = `ComponentProps<${component ? `typeof ${importName(component)}` : "'button'"}>['${event}']`;
      events.push({ name: null, component: figmaName, event, type, layer: current, change });
      return eventMark(events.length - 1);
    }).join('');
  }

  function render(current, parent, root = false, insideButton = false) {
    const role = behavior?.buttons.get(current.id);
    const component = root || insideButton || current.type !== 'INSTANCE' ? null : referenceTo(current, parent);
    const className = root ? base : component ? null : `${base}-${++serial}`;
    const isButton = root ? rootButton : !insideButton && ((current.type === 'INSTANCE' && isButtonName.test(current.name)) || clicks.has(current.id) || Boolean(role));
    let style = component ? [] : styleFor(current, parent, root, variables, isButton);
    // A label's text style goes on the button, so the style prop can change it.
    if (root && inheritedLabel) style.push(...styleFor(inheritedLabel, current, false, variables).filter((line) => INHERITED.test(line)));
    if (current === inheritedLabel) style = style.filter((line) => !INHERITED.test(line));
    if (root && code?.position) style = [...code.position, ...style.filter((line) => line !== 'position: relative;').map((line) => line === 'width: fit-content;' ? 'width: max-content;' : line)];
    // First, so the declarations from Figma win.
    if (root && code?.reset) style = ['border: 0;', 'padding: 0;', ...(style.some((line) => line.startsWith('background-color:')) ? [] : ['background-color: transparent;']), ...style];
    // Months have four to six weeks, so the height follows the dates.
    if (behavior?.calendar && (current === node || containsNode(current, behavior.calendar.days.id))) style = style.filter((line) => !line.startsWith('height:'));
    if (current.id === behavior?.calendar?.days.id) {
      const day = `${base}-day`;
      const calendar = calendarRules(behavior.calendar, day, variables);
      rules.push({ className, style: [...style.filter((line) => !/^(?:display|flex-|justify-|align-items|gap|row-gap|width)/.test(line)), ...calendar.grid] });
      rules.push({ className: day, style: [...calendar.day, ...dayRadius(behavior.calendar.day, variables)] });
      stateCss = `\n\n${calendar.css}`;
      return daysJsx(className, day);
    }
    if (!component) rules.push({ className, style });
    const press = role && (code.clicks?.[role.role] ?? (behavior.closes.includes(role.role) ? code.close : `() => on${role.role}?.()`));
    const disabled = code?.disabled?.[role?.role] ? ` disabled={${code.disabled[role.role]}}` : '';
    if (role?.icon) {
      const box = current.absoluteBoundingBox;
      const color = paintColor(iconPaint(current), variables);
      style.push('display: flex;', 'align-items: center;', 'justify-content: center;', `font: ${Math.round(Math.min(box.width, box.height))}px/1 sans-serif;`, ...(color ? [`color: ${color};`] : []));
      return `<button className="${className}" type="button" aria-label={${role.icon.prop}} onClick={${press}}${disabled}><span aria-hidden="true">${role.icon.sign}</span></button>`;
    }
    const children = component ? '' : (current.children ?? []).map((child) => render(child, current, false, insideButton || isButton)).join('\n');
    const tag = isButton ? 'button' : root && code ? code.element : insideButton || current.type === 'TEXT' || code?.element === 'span' ? 'span' : 'div';
    const actions = clicks.get(current.id);
    const change = actions && `setVisibility((current) => ({ ...current, ${actions.map(({ variableId, value }) => `${JSON.stringify(variableId)}: ${value}`).join(', ')} }))`;
    // A button without a role in a named behavior is reported as a mistake instead.
    const passes = library && !root && !role && (component ? component.events.length && !(behavior && component.button) : !insideButton && !behavior && isButton && isButtonName.test(current.name));
    const click = passes ? passOn(current, component, change) : role ? ` onClick={${press}}${disabled}`
      : !actions ? '' : root ? ` onClick={(event) => { ${change}; props.onClick?.(event); }}` : ` onClick={() => ${change}}`;
    const visibleVariable = current.boundVariables?.visible?.id;
    const bound = visibleVariable && targets.has(visibleVariable);
    const idAttribute = actions || bound ? ` data-figma-node-id=${JSON.stringify(current.id)}` : '';
    const type = tag === 'button' ? ' type="button"' : '';
    const isMonth = current.id === behavior?.calendar?.title.id;
    const titleId = isMonth ? ' id={titleId} aria-live="polite"' : code?.titled && behavior.texts.get(current.id) === code.titled ? ' id={titleId}' : '';
    // Each date says its weekday.
    const spoken = behavior?.calendar && current.name === 'Weekdays' ? ' aria-hidden="true"' : '';
    const attributes = root
      ? `${type}${code?.attributes ?? ' {...props}'} className={"${className}" + (className ? ' ' + className : '')}${idAttribute}${click}${code?.handlers ?? ''}`
      : ` className="${className}"${type}${titleId}${spoken}${idAttribute}${click}`;
    const content = isMonth ? code.title : current.type !== 'TEXT' ? `${children}${root ? code?.after ?? '' : ''}` : labels.has(current) ? `{${labels.get(current)}}` : escapeText(current.characters);
    const element = component ? referenceJsx(component, current, `${idAttribute}${click}`) : `<${tag}${attributes}>${content}</${tag}>`;
    if (!bound) return element;
    const conditional = `visibility[${JSON.stringify(visibleVariable)}] && ${element}`;
    return root ? conditional : `{${conditional}}`;
  }

  const marked = render(node, node, true);
  nameEvents(events, new Set([...labels.values(), ...behavior?.events ?? []]));
  const drawn = events.reduce((source, { name: prop, event, change }, index) => source.replace(eventMark(index), () =>
    change ? ` onClick={${prop ? `(event) => { ${change}; ${prop}?.(event); }` : `() => ${change}`}}` : prop ? ` ${event}={${prop}}` : ''), marked);
  for (const layer of new Set(events.filter(({ name: prop, change }) => !prop && !change).map(({ layer }) => layer))) {
    notes.push({ node: `${layer.name} (${layer.id})`, message: '이름이 같은 컴포넌트가 여러 개라 입력·클릭을 앱으로 전달하지 않습니다. 레이어 이름을 SendButton처럼 영문으로 서로 다르게 바꾸세요' });
  }
  const passed = events.filter(({ name: prop }) => prop);
  const jsx = code?.wrap ? code.wrap(drawn) : drawn;
  const props = Object.fromEntries([...labels].map(([layer, prop]) => [prop, layer.characters ?? '']));
  for (const { icon } of behavior?.buttons.values() ?? []) if (icon) props[icon.prop] = icon.label;
  const element = rootButton ? 'button' : code?.element ?? 'div';
  const own = Object.keys(props).filter((prop) => prop !== 'children');
  // Without a label prop the children come from Figma and cannot be replaced.
  const behaviorProps = (code?.types ?? []).map((type) => type.slice(0, type.search(/\??:/)));
  const omitted = [...('children' in props ? [] : ['children']), ...own, ...passed.map(({ name: prop }) => prop), ...behaviorProps.filter((prop) => prop !== 'children'), ...(code?.element === 'dialog' ? ['ref'] : []), ...(code?.element === 'span' ? ['id'] : [])];
  const htmlProps = omitted.length ? `Omit<ComponentProps<'${element}'>, ${omitted.map((prop) => `'${prop}'`).join(' | ')}>` : `ComponentProps<'${element}'>`;
  const isString = (prop) => ICON_LABELS.includes(prop) || stringProps.has(prop);
  const members = [...own.map((prop) => `${prop}?: ${isString(prop) ? 'string' : 'ReactNode'}`), ...passed.map(({ name: prop, type }) => `${prop}?: ${type}`), ...(code?.types ?? [])];
  const types = `export type ${name}Props = ${htmlProps}${members.length ? ` & { ${members.join('; ')} }` : ''};\n`;
  const typeImports = ['ComponentProps', ...(own.some((prop) => !isString(prop)) ? ['ReactNode'] : []), ...(code?.typeImports ?? [])];
  const values = code?.values ?? (targets.size ? ['useState'] : []);
  const reactImport = values.length
    ? `import { ${values.join(', ')}, ${typeImports.map((type) => `type ${type}`).join(', ')} } from 'react';`
    : `import type { ${typeImports.join(', ')} } from 'react';`;
  const parameters = ['className', ...Object.entries(props).map(([prop, value]) => `${prop} = ${JSON.stringify(value)}`), ...passed.map(({ name: prop }) => prop), ...(code?.parameters ?? []), '...props'].join(', ');
  const source = fileKey ? ` Source: https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(':', '-')}.` : '';
  const state = code?.state ?? (targets.size ? `  const [visibility, setVisibility] = useState<Record<string, boolean>>(${JSON.stringify(Object.fromEntries(targets))});\n` : '');
  const componentImports = [...imports.values()].map((component) =>
    `import { ${component.name}${component.local === component.name ? '' : ` as ${component.local}`} } from '${library.path(node.id, component)}';\n`).join('');
  const tsx = `${reactImport}\n${componentImports}import './${name}.css';\n\n${code?.helpers ? `${code.helpers}\n` : ''}${types}\n/** ${code ? `${code.about} ` : ''}Generated from Figma node ${node.id}.${source} */\nexport function ${name}({ ${parameters} }: ${name}Props) {\n${state}  return (\n    ${jsx.split('\n').join('\n    ')}\n  );\n}\n`;
  const css = (list) => list.map(({ className, style }) => `.${className} {\n${style.map((line) => `  ${line}`).join('\n')}\n}`).join('\n\n');
  const markup = `${state}${jsx}`;
  const states = stateRules({ markup, rules, props }, (figmaNode.states ?? []).map((item) => ({ ...item, rendered: convertNode(item.node, variables, false, fileKey, name, library) })));
  notes.push(...states.notes);
  const extra = `${stateCss}${states.css ? `\n\n${states.css}` : ''}${code?.css ? `\n\n${code.css}` : ''}`;
  return { name, tsx, css: `@import './tokens.css';\n\n${css(rules)}${extra}\n`, props, style: rules[0].style, markup, rules, fixed: `${markup}\n${css(rules.slice(1))}${stateCss}`,
    labels: new Map([...labels].map(([layer, prop]) => [layer.id, prop])), stringProps, uses: [...imports.keys()], linked, notes,
    events: events.map(({ name: prop, component, event, layer, change }) => ({ name: prop, component, event, layer: layer.name, ...(change ? { handled: true } : {}) })) };
}
