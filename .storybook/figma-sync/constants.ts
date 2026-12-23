export const REPOSITORY = 'sprout-woof/design-system';
export const WORKFLOW = 'figma-sync.yml';
export const WORKFLOW_URL = `https://github.com/${REPOSITORY}/actions/workflows/${WORKFLOW}`;

export const START = 'figma-sync/start';
export const REQUEST_STATE = 'figma-sync/request-state';
export const STATE = 'figma-sync/state';

export interface SyncState {
  status: 'idle' | 'running' | 'unchanged' | 'opened' | 'failed';
  message?: string;
  url?: string;
}
