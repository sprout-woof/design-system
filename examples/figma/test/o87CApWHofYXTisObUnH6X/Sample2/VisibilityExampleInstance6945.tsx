import { useState } from 'react';
import './VisibilityExampleInstance6945.css';

/** Generated from Figma node 69:45. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=69-45. */
export function VisibilityExampleInstance6945() {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({"VariableID:45:16":true});
  return (
    <div className="figma-sample2__visibility-example-instance6945"><div className="figma-sample2__visibility-example-instance6945-1"><button className="figma-sample2__visibility-example-instance6945-2" type="button" data-figma-node-id="I69:45;45:19" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": false }))}><span className="figma-sample2__visibility-example-instance6945-3">{"Hide target"}</span></button>
    <button className="figma-sample2__visibility-example-instance6945-4" type="button" data-figma-node-id="I69:45;45:22" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": true }))}><span className="figma-sample2__visibility-example-instance6945-5">{"Show target"}</span></button></div>
    {visibility["VariableID:45:16"] && <button className="figma-sample2__visibility-example-instance6945-6" type="button" data-figma-node-id="I69:45;46:19"><span className="figma-sample2__visibility-example-instance6945-7">{"Target disappears"}</span></button>}</div>
  );
}
