export const LIST = 'react-library/list';
export const ADD = 'react-library/add';
export const STATE = 'react-library/state';

export interface LibraryState {
  status: 'loading' | 'ready' | 'adding' | 'failed';
  components: { name: string; added: boolean }[];
  message?: string;
}
