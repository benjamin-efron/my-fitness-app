import { orStorageFailed } from './storage';
import type { TokenStorage } from './storage';

/**
 * Replaces `tokenStorage.ts` in a browser, which only testing uses, since
 * secure storage does nothing there. It isn't secure, so it must never be used
 * on a phone: only the bundler picks it, by its name. It survives a reload, and
 * is gone when the tab closes.
 */
export const tokenStorage: TokenStorage = {
  getItem: (key) => orStorageFailed('read', () => sessionStorage.getItem(key)),
  setItem: (key, value) => orStorageFailed('save', () => sessionStorage.setItem(key, value)),
  removeItem: (key) => orStorageFailed('remove', () => sessionStorage.removeItem(key)),
};
