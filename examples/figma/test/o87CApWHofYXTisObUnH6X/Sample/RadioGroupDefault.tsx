import { useId, type ComponentProps, type ReactNode } from 'react';
import './RadioGroupDefault.css';

/** An option's text, or its submitted value and text when they differ. */
type Option = string | { value: string; label: string };
const toItem = (option: Option) => typeof option === 'string' ? { value: option, label: option } : option;

export type RadioGroupDefaultProps = Omit<ComponentProps<'fieldset'>, 'children' | 'defaultValue'> & {
  label?: ReactNode;
  options?: readonly Option[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
};

/** Native radio group: every RadioOption requires Radio and Label. Pass value to control it. Generated from Figma node 32:27. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=32-27. */
export function RadioGroupDefault({ label = "배송 방법", options = ["일반 배송","빠른 배송","직접 수령"], value, defaultValue, onValueChange, name, required, className, style, ...props }: RadioGroupDefaultProps) {
  const id = useId();
  return <fieldset {...props} className={"figma-test__sample__radio-group" + (className ? ' ' + className : '')} style={style}><legend>{label}</legend>{options.map(toItem).map((item) => <label key={item.value}><input type="radio" name={name ?? id} value={item.value} required={required} {...(value === undefined ? { defaultChecked: item.value === defaultValue } : { checked: item.value === value })} onChange={() => onValueChange?.(item.value)} />{item.label}</label>)}</fieldset>;
}
