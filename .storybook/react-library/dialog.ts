import { useSyncExternalStore } from 'react';

// The button is in the sidebar and the dialog in the toolbar, so they share this state.
let open = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function setDialogOpen(next: boolean) {
  open = next;
  listeners.forEach((listener) => listener());
}
export const useDialogOpen = () => useSyncExternalStore(subscribe, () => open);
