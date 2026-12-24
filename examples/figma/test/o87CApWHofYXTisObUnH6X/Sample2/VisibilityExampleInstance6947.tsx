import { useState } from 'react';
import './VisibilityExampleInstance6947.css';

/** Generated from Figma node 69:47. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-47. */
export function VisibilityExampleInstance6947() {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({"VariableID:45:16":true});
  return (
    <div className="figma-sample2__visibility-example-instance6947"><div className="figma-sample2__visibility-example-instance6947-1"><button className="figma-sample2__visibility-example-instance6947-2" type="button" data-figma-node-id="I69:47;45:19" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": false }))}><span className="figma-sample2__visibility-example-instance6947-3">{"Hide target"}</span></button>
    <button className="figma-sample2__visibility-example-instance6947-4" type="button" data-figma-node-id="I69:47;45:22" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": true }))}><span className="figma-sample2__visibility-example-instance6947-5">{"Show target"}</span></button></div>
    {visibility["VariableID:45:16"] && <button className="figma-sample2__visibility-example-instance6947-6" type="button" data-figma-node-id="I69:47;46:19"><span className="figma-sample2__visibility-example-instance6947-7">{"Target disappears"}</span></button>}</div>
  );
}
