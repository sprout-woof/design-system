import { addComponents, listComponents } from '../../scripts/react-library/library.mjs';
import { addInstance, removeInstance, renameInstance, saveOverrides } from '../../scripts/react-library/projects.mjs';
import { publishLibrary } from '../../scripts/react-library/publish.mjs';
import { REPOSITORY } from '../figma-sync/constants.ts';
import { ADD, INSTANCE, LIST, PUBLISH, REQUEST_STATE, SAVE, STATE, type InstanceRequest, type LibraryState, type Overrides } from './constants.ts';

interface Channel {
  on(event: string, listener: (value?: unknown) => void): void;
  emit(event: string, value: unknown): void;
}

const reason = (error: unknown) => {
  const { stderr, message } = error as { stderr?: string; message?: string };
  return stderr?.trim() || message || String(error);
};

/** Changes files of the developer's working copy, and uploads them with the developer's own git and gh login. */
export function registerReactLibrary(channel: Channel) {
  let state: LibraryState = { status: 'loading', components: [] };
  let busy = false;
  const update = (next: Partial<LibraryState>) => { state = { ...state, message: undefined, url: undefined, added: undefined, ...next }; channel.emit(STATE, state); };
  const work = async (task: () => Promise<void>) => {
    if (busy) { channel.emit(STATE, state); return; }
    busy = true;
    try { await task(); } catch (error) { update({ status: 'failed', message: reason(error) }); } finally { busy = false; }
  };
  channel.on(REQUEST_STATE, () => channel.emit(STATE, state));
  channel.on(LIST, (project) => void work(async () => {
    if (typeof project !== 'string') return;
    update({ status: 'loading', components: [] });
    update({ status: 'ready', components: await listComponents(project) });
  }));
  channel.on(ADD, (value) => void work(async () => {
    const { project, names } = (value ?? {}) as { project?: unknown; names?: unknown };
    if (typeof project !== 'string' || !Array.isArray(names) || !names.every((name) => typeof name === 'string')) return;
    update({ status: 'adding' });
    const added = await addComponents(project, names);
    update({ status: 'ready', components: await listComponents(project), message: `추가했습니다: ${added.join(', ')}` });
  }));
  channel.on(SAVE, (value) => void work(async () => {
    const { project, overrides } = (value ?? {}) as { project?: unknown; overrides?: Overrides };
    if (typeof project !== 'string' || !overrides || typeof overrides !== 'object') return;
    update({ status: 'saving' });
    await saveOverrides(project, overrides);
    update({ status: 'ready', message: '저장했습니다.' });
  }));
  channel.on(INSTANCE, (value) => void work(async () => {
    const { project, component, id, name } = (value ?? {}) as InstanceRequest;
    if (![project, component, id ?? '', name ?? ''].every((text) => typeof text === 'string')) return;
    update({ status: 'saving' });
    if (id === undefined) {
      const added = { project, component, id: await addInstance(project, component, name) };
      update({ status: 'ready', added, message: '인스턴스를 추가했습니다.' });
    } else if (name === undefined) {
      await removeInstance(project, component, id);
      update({ status: 'ready', message: '인스턴스를 삭제했습니다.' });
    } else {
      await renameInstance(project, component, id, name);
      update({ status: 'ready', message: '이름을 바꿨습니다.' });
    }
  }));
  channel.on(PUBLISH, () => void work(async () => {
    update({ status: 'publishing' });
    const url = await publishLibrary({ repository: REPOSITORY });
    update({ status: 'ready', ...(url ? { url, message: 'PR을 올렸습니다.' } : { message: '올릴 변경이 없습니다.' }) });
  }));
}
