import { useId } from 'react';
import './RadioGroupDefault.css';

/** Native radio group: every RadioOption requires Radio and Label. Generated from Figma node 32:27. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=32-27. */
export function RadioGroupDefault() {
  const name = useId();
  return <fieldset className="figma-test__sample__radio-group"><legend>{"배송 방법"}</legend><label><input type="radio" name={name} value="0" />{"일반 배송"}</label><label><input type="radio" name={name} value="1" />{"빠른 배송"}</label><label><input type="radio" name={name} value="2" />{"직접 수령"}</label></fieldset>;
}
