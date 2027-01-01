import { useSyncExternalStore } from 'react';

import { createSession } from './session';
import type { Session } from './session';
import type { UsableSettings } from './settings';
import { tokenStorage } from './tokenStorage';

let session: Session | undefined;

/** The app's only session, made the first time it's needed. */
function appSession(settings: UsableSettings): Session {
  session ??= createSession({ settings, storage: tokenStorage, fetch: (url, init) => fetch(url, init) });
  return session;
}

/**
 * What's happening with signing in, and what can be done about it. It carries
 * on when the screen is left, and is the same when it's opened again.
 */
export function useSignIn(settings: UsableSettings) {
  const { getState, subscribe, ...actions } = appSession(settings);
  return { state: useSyncExternalStore(subscribe, getState, getState), ...actions };
}
