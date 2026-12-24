import { addComponents, listComponents } from '../../scripts/react-library/library.mjs';
import { ADD, LIST, STATE, type LibraryState } from './constants.ts';

interface Channel {
  on(event: string, listener: (value?: unknown) => void): void;
  emit(event: string, value: unknown): void;
}

const reason = (error: unknown) => {
  const { stderr, message } = error as { stderr?: string; message?: string };
  return stderr?.trim() || message || String(error);
};

/** Adds files to the developer's working copy, so the component shows up in the running Storybook. */
export function registerReactLibrary(channel: Channel, add = addComponents, list = listComponents) {
  let state: LibraryState = { status: 'loading', components: [] };
  let busy = false;
  const update = (next: Partial<LibraryState>) => { state = { ...state, message: undefined, ...next }; channel.emit(STATE, state); };
  const work = async (task: () => Promise<void>) => {
    if (busy) { channel.emit(STATE, state); return; }
    busy = true;
    try { await task(); } catch (error) { update({ status: 'failed', message: reason(error) }); } finally { busy = false; }
  };
  channel.on(LIST, () => void work(async () => {
    update({ status: 'loading' });
    update({ status: 'ready', components: await list() });
  }));
  channel.on(ADD, (names) => void work(async () => {
    if (!Array.isArray(names) || !names.every((name) => typeof name === 'string')) return;
    update({ status: 'adding' });
    const added = await add(names);
    update({ status: 'ready', components: await list(), message: `추가했습니다: ${added.join(', ')}. 왼쪽 목록의 React에서 볼 수 있습니다.` });
  }));
}
