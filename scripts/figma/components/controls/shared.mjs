export function one(parent, name) {
  const matches = (parent.children ?? []).filter((child) => child.name === name);
  if (matches.length !== 1) throw new Error(`${parent.name} (${parent.id}): expected exactly one ${name}`);
  return matches[0];
}

export function label(node) {
  if (node.type !== 'TEXT' || !node.characters?.trim()) throw new Error(`${node.name} (${node.id}): text is required`);
  return node.characters.trim();
}

export function children(parent, names) {
  const actual = (parent.children ?? []).map((child) => child.name).sort();
  if (JSON.stringify(actual) !== JSON.stringify([...names].sort())) {
    throw new Error(`${parent.name} (${parent.id}): expected ${names.join(', ')} layers`);
  }
}

export function optionLabels(node, items, read) {
  const values = items.map(read);
  if (new Set(values).size !== values.length) throw new Error(`${node.name} (${node.id}): Option labels must be unique`);
  return values;
}

export const width = (node) => `${Number(node.absoluteBoundingBox?.width ?? 260)}px`;
export const text = JSON.stringify;
export const rootClass = (name) => `className={"${name}" + (className ? ' ' + className : '')} style={style}`;
export const OPTION = `/** An option's text, or its submitted value and text when they differ. */
type Option = string | { value: string; label: string };
const toItem = (option: Option) => typeof option === 'string' ? { value: option, label: option } : option;
`;
