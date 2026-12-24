export const REPOSITORY = 'sprout-woof/design-system';
export const WORKFLOW = 'figma-sync.yml';
export const WORKFLOW_URL = `https://github.com/${REPOSITORY}/actions/workflows/${WORKFLOW}`;

export const START = 'figma-sync/start';
export const REQUEST_STATE = 'figma-sync/request-state';
export const STATE = 'figma-sync/state';
export const LIST = 'figma-sync/list-files';
export const FILES = 'figma-sync/files';
export const ADD = 'figma-sync/add-file';

export interface SyncState {
  status: 'idle' | 'running' | 'unchanged' | 'opened' | 'failed';
  message?: string;
  url?: string;
}

export interface FigmaFile {
  key: string;
  name: string;
  project: string;
  registered: boolean;
}

export interface FileList {
  status: 'idle' | 'loading' | 'ready' | 'failed';
  message?: string;
  files?: FigmaFile[];
}
