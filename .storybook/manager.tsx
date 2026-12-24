import { addons, types } from 'storybook/manager-api';
import { FigmaSync } from './figma-sync/FigmaSync';
import { AddComponents } from './react-library/AddComponents';
import { COLORS_PAGE } from './react-library/constants';
import { renderLabel } from './react-library/SidebarButtons';

addons.register('figma-sync', () => {
  addons.add('figma-sync/tool', { type: types.TOOL, title: 'Figma 동기화', render: FigmaSync });
});

// Only the local Storybook can add files, so the published one gets neither the button nor the dialog.
if ((globalThis as { CONFIG_TYPE?: string }).CONFIG_TYPE !== 'PRODUCTION') {
  addons.register('react-library', () => {
    addons.add('react-library/dialog', { type: types.TOOL, title: 'React 컴포넌트 추가', render: AddComponents });
  });
  addons.setConfig({
    sidebar: { renderLabel },
    // The page that edits colors has its own controls and needs the room.
    layoutCustomisations: { showPanel: (state: { storyId?: string }, shown: boolean) => state.storyId === COLORS_PAGE ? false : shown },
  });
}
