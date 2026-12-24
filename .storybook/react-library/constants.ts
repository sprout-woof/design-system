export const LIST = 'react-library/list';
export const ADD = 'react-library/add';
export const STATE = 'react-library/state';

export interface LibraryComponent {
  name: string;
  added: boolean;
  docs: string;
  /** Address of a page with only the example, or null. */
  preview: string | null;
}

export interface LibraryState {
  status: 'loading' | 'ready' | 'adding' | 'failed';
  components: LibraryComponent[];
  message?: string;
}
