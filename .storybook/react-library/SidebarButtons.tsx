import { CogIcon, EditIcon } from '@storybook/icons';
import React, { type ReactNode, type SyntheticEvent } from 'react';
import type { API } from 'storybook/manager-api';
import { isStatic, PANEL } from './constants';
import { openDialog } from './dialog';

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

/** Adds a button to the React folder of each project (add components) and to each component of a project (change how it looks). */
export function renderLabel(item: { type: string; id: string; name: string; importPath?: string; children?: string[] }, api: API, context?: { location: string }) {
  if (context?.location === 'bottom-bar') return item.name;
  if (item.type === 'group' && item.name === 'React') {
    const [child] = item.children ?? [];
    const first = child ? api.resolveStory(child) as { importPath?: string } | undefined : undefined;
    const project = first?.importPath?.match(/\/examples\/react\/projects\/([^/]+)\//)?.[1];
    if (isStatic || !project) return item.name;
    // The dialog belongs to the toolbar, which may be hidden.
    const add = () => { api.toggleToolbar(true); openDialog(project); };
    return <>{item.name}<SidebarButton label={`${project} React 컴포넌트 추가`} onPress={add}><CogIcon size={14} /></SidebarButton></>;
  }
  const place = item.type === 'component' && item.importPath?.match(/\/(examples\/react\/projects\/([^/]+)\/([^/]+)\/)/);
  if (!place) return item.name;
  const [, folder, project, component] = place;
  const edit = () => {
    const current = api.getCurrentStoryData();
    // The first entry is the Docs page, where a dialog has to be opened first.
    const first = item.children?.find((id) => !id.endsWith('--docs'));
    if (first && !(current?.type === 'story' && current.importPath?.includes(folder))) api.selectStory(first);
    api.togglePanelPosition('right');
    api.togglePanel(true);
    api.setSelectedPanel(PANEL);
  };
  return <>{item.name}<SidebarButton label={`${project} ${component} 수정`} onPress={edit}><EditIcon size={14} /></SidebarButton></>;
}
