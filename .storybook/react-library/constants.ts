export const LIST = 'react-library/list';
export const ADD = 'react-library/add';
export const SAVE = 'react-library/save-colors';
export const PUBLISH = 'react-library/publish';
export const REQUEST_STATE = 'react-library/request-state';
export const STATE = 'react-library/state';
/** Story id of the page that edits colors. */
export const COLORS_PAGE = 'react-colors--edit';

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
  /** Pull request made by the last upload. */
  url?: string;
}
