import React, { useEffect, useState } from 'react';
import { Button } from 'storybook/internal/components';
import { addons, types, useChannel } from 'storybook/manager-api';
import { AddProject } from './figma-sync/AddProject';
import { AddComponents } from './react-library/AddComponents';
import { REQUEST_STATE, START, STATE, WORKFLOW_URL, type SyncState } from './figma-sync/constants';

const isStatic = (globalThis as { CONFIG_TYPE?: string }).CONFIG_TYPE === 'PRODUCTION';
const results: Record<SyncState['status'], string> = {
  idle: '',
  running: '진행 상황',
  unchanged: '변경 없음',
  opened: 'PR 확인',
  failed: '실패 원인',
};

function FigmaSync() {
  const [state, setState] = useState<SyncState>({ status: 'idle' });
  const emit = useChannel({ [STATE]: setState });
  useEffect(() => { if (!isStatic) emit(REQUEST_STATE); }, []);

  // A published Storybook has no local gh login, so it hands over to GitHub, which checks permission.
  if (isStatic) {
    return <Button asChild variant="ghost" size="small" ariaLabel={false}><a href={WORKFLOW_URL} target="_blank" rel="noreferrer">Figma 동기화 ↗</a></Button>;
  }
  const running = state.status === 'running';
  return (
    <>
      <Button variant="ghost" size="small" ariaLabel={false} disabled={running} onClick={() => emit(START)}>
        {running ? 'Figma 동기화 중…' : 'Figma 동기화'}
      </Button>
      <AddProject disabled={running} />
      <AddComponents />
      <span role="status" style={{ alignSelf: 'center', maxWidth: 480, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }} title={state.message}>
        {state.url && <a href={state.url} target="_blank" rel="noreferrer">{results[state.status]} ↗</a>}
        {state.message && ` ${state.message}`}
      </span>
    </>
  );
}

addons.register('figma-sync', () => {
  addons.add('figma-sync/tool', { type: types.TOOL, title: 'Figma 동기화', render: FigmaSync });
});
