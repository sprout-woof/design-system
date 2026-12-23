import { useState } from 'react';
import './VisibilityExampleInstance4919.css';

/** Generated from Figma node 49:19. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=49-19. */
export function VisibilityExampleInstance4919() {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({"VariableID:45:16":true});
  return (
    <div className="figma-sample__visibility-example-instance4919"><div className="figma-sample__visibility-example-instance4919-1"><button className="figma-sample__visibility-example-instance4919-2" type="button" data-figma-node-id="I49:19;45:19" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": false }))}><span className="figma-sample__visibility-example-instance4919-3">{"Hide target"}</span></button>
    <button className="figma-sample__visibility-example-instance4919-4" type="button" data-figma-node-id="I49:19;45:22" onClick={() => setVisibility((current) => ({ ...current, "VariableID:45:16": true }))}><span className="figma-sample__visibility-example-instance4919-5">{"Show target"}</span></button></div>
    {visibility["VariableID:45:16"] && <button className="figma-sample__visibility-example-instance4919-6" type="button" data-figma-node-id="I49:19;46:19"><span className="figma-sample__visibility-example-instance4919-7">{"Target disappears"}</span></button>}</div>
  );
}
