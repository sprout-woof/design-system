import { useState, type ComponentProps } from 'react';
import { ButtonPrimary } from './ButtonPrimary';
import { ButtonOutline } from './ButtonOutline';
import './VisibilityExample.css';

export type VisibilityExampleProps = Omit<ComponentProps<'div'>, 'children' | 'onButtonOutlineClick'> & { onButtonOutlineClick?: ComponentProps<typeof ButtonOutline>['onClick'] };

/** Generated from Figma node 45:17. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=45-17. */
export function VisibilityExample({ className, onButtonOutlineClick, ...props }: VisibilityExampleProps) {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({"VariableID:45:16":true});
  return (
    <div {...props} className={"figma-test__sample__visibility-example" + (className ? ' ' + className : '')}><div className="figma-test__sample__visibility-example-1"><ButtonPrimary style={{"width":"200px"}} data-figma-node-id="45:19" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": false }))}>{"Hide target"}</ButtonPrimary>
    <ButtonPrimary style={{"width":"200px"}} data-figma-node-id="45:22" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": true }))}>{"Show target"}</ButtonPrimary></div>
    {visibility["VariableID:45:16"] && <ButtonOutline style={{"width":"200px"}} data-figma-node-id="46:19" onClick={onButtonOutlineClick}>{"Target disappears"}</ButtonOutline>}</div>
  );
}
