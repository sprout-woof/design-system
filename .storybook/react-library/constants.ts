/** The published Storybook has no server that can write files. */
export const isStatic = (globalThis as { CONFIG_TYPE?: string }).CONFIG_TYPE === 'PRODUCTION';

export const LIST = 'react-library/list';
export const ADD = 'react-library/add';
export const SAVE = 'react-library/save';
export const PUBLISH = 'react-library/publish';
export const INSTANCE = 'react-library/instance';
export const REQUEST_STATE = 'react-library/request-state';
export const STATE = 'react-library/state';
/** The panel tells the preview what it edits, and the preview answers with what it knows about the project and the selected part. */
export const PANEL = 'react-library/panel';
export const EDIT = 'react-library/edit';
export const PICKER_READY = 'react-library/picker-ready';
export const CONTEXT = 'react-library/context';
export const SELECTED = 'react-library/selected';

export type Changes = Record<string, string>;
export type Parts = Record<string, Changes>;
/** components: changed parts by component ('Dialog') or instance ('Dialog/instance-1'). instances: their names. */
export interface Overrides { theme?: Changes; components?: Record<string, Parts>; instances?: Changes }
/** With only a name it adds an instance, with only an id it removes one, and with both it renames one. */
export interface InstanceRequest { project: string; component: string; id?: string; name?: string }
/** project: null when nothing is being edited. view: an instance without a story, shown in place of the open one. */
export interface Edit { project: string | null; overrides?: Overrides; part?: string | null; view?: string | null }
export interface ProjectContext {
  project: string;
  saved: Overrides;
  tokens: Changes;
  /** Original value of every color that an added component uses. */
  colors: Changes;
  /** Fonts of the Figma components of the project. */
  fonts: string[];
}
/** How the selected part looks now. Colors are #rrggbb, or null when there is none. */
export interface SelectedPart {
  part: string;
  text: string | null;
  background: string | null;
  border: string | null;
  /** The color behind the text, also when the part itself has none. */
  behind: string;
  font: string;
  size: number;
  weight: string;
}

export interface LibraryComponent {
  name: string;
  added: boolean;
  docs: string;
  /** Address of a page with only the example, or null. */
  preview: string | null;
}

export interface LibraryState {
  status: 'loading' | 'ready' | 'adding' | 'saving' | 'publishing' | 'failed';
  components: LibraryComponent[];
  message?: string;
  /** The instance that was just added. */
  added?: { project: string; component: string; id: string };
  /** Pull request made by the last upload. */
  url?: string;
}
