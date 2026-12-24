import { CogIcon } from '@storybook/icons';
import React, { type SyntheticEvent } from 'react';
import type { API } from 'storybook/manager-api';
import { setDialogOpen } from './dialog';

const LABEL = 'React 컴포넌트 추가';
const stop = (event: SyntheticEvent) => event.stopPropagation();

/** A span, because Storybook draws the heading that stays on top while scrolling as a button. */
function SettingsButton({ api }: { api: API }) {
  const show = (event: SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
    // The dialog belongs to the toolbar, which may be hidden.
    api.toggleToolbar(true);
    setDialogOpen(true);
  };
  return (
    <span role="button" tabIndex={0} aria-label={LABEL} title={LABEL} onClick={show}
      // Otherwise the row takes the press and folds the project.
      onPointerDown={stop} onMouseDown={stop} onTouchStart={stop}
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') show(event); }}
      style={{ position: 'absolute', top: 2, right: 30, display: 'inline-flex', padding: 7, cursor: 'pointer' }}>
      <CogIcon size={14} />
    </span>
  );
}

/** Puts the button next to the project React in the sidebar. */
export function renderLabel(item: { type: string; id: string; name: string }, api: API, context?: { location: string }) {
  if (item.type !== 'root' || item.id !== 'react' || context?.location === 'bottom-bar') return item.name;
  return <>{item.name}<SettingsButton api={api} /></>;
}
