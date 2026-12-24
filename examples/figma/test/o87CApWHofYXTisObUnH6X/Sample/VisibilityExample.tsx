import { useState } from 'react';
import './VisibilityExample.css';

/** Generated from Figma node 45:17. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=45-17. */
export function VisibilityExample() {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({"VariableID:45:16":true});
  return (
    <div className="figma-test__sample__visibility-example"><div className="figma-test__sample__visibility-example-1"><button className="figma-test__sample__visibility-example-2" type="button" data-figma-node-id="45:19" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": false }))}><span className="figma-test__sample__visibility-example-3">{"Hide target"}</span></button>
    <button className="figma-test__sample__visibility-example-4" type="button" data-figma-node-id="45:22" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": true }))}><span className="figma-test__sample__visibility-example-5">{"Show target"}</span></button></div>
    {visibility["VariableID:45:16"] && <button className="figma-test__sample__visibility-example-6" type="button" data-figma-node-id="46:19"><span className="figma-test__sample__visibility-example-7">{"Target disappears"}</span></button>}</div>
  );
}
