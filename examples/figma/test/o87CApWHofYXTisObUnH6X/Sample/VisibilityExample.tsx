import { useState, type ComponentProps, type ReactNode } from 'react';
import './VisibilityExample.css';

export type VisibilityExampleProps = Omit<ComponentProps<'div'>, 'children' | 'secondary'> & { secondary?: ReactNode };

/** Generated from Figma node 45:17. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=45-17. */
export function VisibilityExample({ className, secondary = "Target disappears", ...props }: VisibilityExampleProps) {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({"VariableID:45:16":true});
  return (
    <div {...props} className={"figma-test__sample__visibility-example" + (className ? ' ' + className : '')}><div className="figma-test__sample__visibility-example-1"><button className="figma-test__sample__visibility-example-2" type="button" data-figma-node-id="45:19" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": false }))}><span className="figma-test__sample__visibility-example-3">{"Hide target"}</span></button>
    <button className="figma-test__sample__visibility-example-4" type="button" data-figma-node-id="45:22" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": true }))}><span className="figma-test__sample__visibility-example-5">{"Show target"}</span></button></div>
    {visibility["VariableID:45:16"] && <button className="figma-test__sample__visibility-example-6" type="button" data-figma-node-id="46:19"><span className="figma-test__sample__visibility-example-7">{secondary}</span></button>}</div>
  );
}
