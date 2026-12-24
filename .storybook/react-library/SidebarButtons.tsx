import { CogIcon, EditIcon } from '@storybook/icons';
import React, { type ReactNode, type SyntheticEvent } from 'react';
import type { API } from 'storybook/manager-api';
import { COLORS_PAGE, PROJECT_KEY } from './constants';
import { setDialogOpen } from './dialog';

const stop = (event: SyntheticEvent) => event.stopPropagation();

/** A span, because Storybook draws the heading that stays on top while scrolling as a button. */
function SidebarButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  const press = (event: SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onPress();
  };
  return (
    <span role="button" tabIndex={0} aria-label={label} title={label} onClick={press}
      // Otherwise the row takes the press and folds.
      onPointerDown={stop} onMouseDown={stop} onTouchStart={stop}
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') press(event); }}
      style={{ position: 'absolute', top: 2, right: 30, display: 'inline-flex', padding: 7, cursor: 'pointer' }}>
      {children}
    </span>
  );
}

/** Adds a button to the original library (add components) and to React in each project (edit its colors). */
export function renderLabel(item: { type: string; id: string; name: string; importPath?: string }, api: API, context?: { location: string }) {
  if (context?.location === 'bottom-bar') return item.name;
  if (item.type === 'root' && item.id === 'react') {
    // The dialog belongs to the toolbar, which may be hidden.
    const add = () => { api.toggleToolbar(true); setDialogOpen(true); };
    return <>{item.name}<SidebarButton label="React 컴포넌트 추가" onPress={add}><CogIcon size={14} /></SidebarButton></>;
  }
  const project = item.type === 'component' && item.importPath?.match(/\/examples\/react\/projects\/([^/]+)\//)?.[1];
  if (!project) return item.name;
  const edit = () => { localStorage.setItem(PROJECT_KEY, project); api.selectStory(COLORS_PAGE); };
  return <>{item.name}<SidebarButton label={`${project} React 색상 수정`} onPress={edit}><EditIcon size={14} /></SidebarButton></>;
}
