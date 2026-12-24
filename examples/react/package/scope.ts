import { createContext, use } from 'react';

export const Scope = createContext<string | undefined>(undefined);
/** Added to every part of the components when the package is built. Unlike a hook, use() may be called in a condition. */
export const useScope = () => use(Scope);
