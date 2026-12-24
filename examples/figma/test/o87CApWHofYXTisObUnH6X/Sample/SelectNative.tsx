import type { ComponentProps, ReactNode } from 'react';
import './SelectNative.css';

/** An option's text, or its submitted value and text when they differ. */
type Option = string | { value: string; label: string };
const toItem = (option: Option) => typeof option === 'string' ? { value: option, label: option } : option;

export type SelectNativeProps = Omit<ComponentProps<'select'>, 'children' | 'multiple'> & { label?: ReactNode; placeholder?: string; options?: readonly Option[] };

/** Native select. className and style apply to the outer label; other props go to the select. Generated from Figma node 17:9. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=17-9. */
export function SelectNative({ label = "크기", placeholder = "크기를 선택하세요", options = ["작게","보통","크게"], value, defaultValue = '', className, style, ...props }: SelectNativeProps) {
  return <label className={"figma-test__sample__select-native" + (className ? ' ' + className : '')} style={style}><span>{label}</span><select {...props} {...(value === undefined ? { defaultValue } : { value })}><option value="" disabled>{placeholder}</option>{options.map(toItem).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>;
}
