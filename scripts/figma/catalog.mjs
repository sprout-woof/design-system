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
      event: entry.event ?? null,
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
  /** Texts and options that the component accepts, with their Figma defaults. style is always accepted. */
  props: Record<string, string | string[]>;
  /** The callback for the component's main interaction. onValueChange receives the value; the others receive the event. */
  event: 'onClick' | 'onChange' | 'onValueChange' | null;
  /** Figma instances of this component, as the props that differ from it. */
  instances: { id: string; props: Record<string, unknown> }[];
};

export declare const catalog: CatalogEntry[];
`;
