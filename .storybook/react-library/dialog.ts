import { useSyncExternalStore } from 'react';

// The button is in the sidebar and the dialog in the toolbar, so they share this state.
/** The project to add components to, or null when the dialog is closed. */
let project: string | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function openDialog(next: string | null) {
  project = next;
  listeners.forEach((listener) => listener());
}
export const useDialogProject = () => useSyncExternalStore(subscribe, () => project);
