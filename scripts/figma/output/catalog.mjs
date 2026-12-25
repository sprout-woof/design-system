/**
 * Source of the package's catalog module, which lists every exported component by its Figma ID.
 * pages: [{ file: path of the page's index.ts, manifest }]
 */
export function catalogSource(pages) {
  const entries = pages.flatMap(({ manifest }, index) => manifest.filter(({ type }) => type === 'COMPONENT').map((entry) => {
    const data = {
      id: `${entry.file_key}/${entry.original_id}`,
      name: entry.name,
      project: entry.project_name,
      page: entry.page_name,
      props: entry.props ?? {},
      events: entry.events ?? [],
      instances: (entry.instances ?? []).map(({ original_id, props }) => ({ id: `${entry.file_key}/${original_id}`, props })),
    };
    return `  { ...${JSON.stringify(data)}, component: page${index}.${entry.output.replace(/\.tsx$/, '')} },\n`;
  }));
  const imports = pages.map(({ file }, index) => `import * as page${index} from ${JSON.stringify(file)};\n`);
  return `${imports.join('')}export const catalog = [\n${entries.join('')}];\n`;
}

export const catalogTypes = `import type { ComponentType } from 'react';

export type CatalogEntry = {
  /** <Figma file key>/<node ID>. Stays the same when the component is renamed. */
  id: string;
  /** Names in Figma. */
  name: string;
  project: string;
  page: string;
  component: ComponentType<any>;
  /** Texts and options that the component accepts, with their Figma defaults. style is always accepted, and instances may also set the style props of inner elements. */
  props: Record<string, string | string[]>;
  /**
   * Callbacks for what the user does. onValueChange receives the value, onClick and onChange the event, and onClose, onAction,
   * and onConfirm nothing. Those of a component inside have its name, such as onButtonClick, and receive the same.
   */
  events: \`on\${string}\`[];
  /** Figma instances of this component, as the props that differ from it. */
  instances: { id: string; props: Record<string, unknown> }[];
};

export declare const catalog: CatalogEntry[];
`;
