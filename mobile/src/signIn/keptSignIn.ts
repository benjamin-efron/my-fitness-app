import { createNamespacedStorage } from 'amazon-cognito-identity-js';

import type { TokenStorage } from './storage';

/** Every name the Cognito library saves something under. */
const SAVED = [
  'accessToken',
  'idToken',
  'refreshToken',
  'clockDrift',
  'clockDriftUnit',
  'signInDetails',
  'deviceMetadata',
] as const;

/** What it keeps halfway through signing in. It's never worth saving, since leaving halfway starts over. */
const HALFWAY = ['signInState', 'signUpState'];

/**
 * The sign-in as it's saved on the phone. The library uses `storage`, and the
 * rest is for what it leaves to the app when saving or removing fails partway.
 */
export function keepSignIn(tokenStorage: TokenStorage, clientId: string) {
  // Named after the client, so a build for another user pool doesn't pick up these tokens.
  const saved = createNamespacedStorage(tokenStorage, `signIn.${clientId}`);
  const halfway = new Map<string, string>();
  // What couldn't be saved. Cognito replaces the refresh token each time it's used, so when saving the
  // new one fails, such as when the phone was just locked, the old one is no use any more.
  const unsaved = new Map<string, string>();
  // The last one read or saved. The library reads it again before saving what replaces it, and a phone
  // that was just locked can't be read either, so without this it would never get as far as saving.
  let refreshToken: string | null = null;

  async function read(key: string): Promise<string | null> {
    if (key !== 'refreshToken') {
      return saved.getItem(key);
    }
    const before = refreshToken;
    try {
      const value = await saved.getItem(key);
      if (refreshToken === before) {
        refreshToken = value; // Otherwise it was replaced or removed meanwhile.
      }
      return value;
    } catch (error) {
      if (refreshToken !== null) {
        return refreshToken;
      }
      throw error;
    }
  }

  const storage: TokenStorage = {
    async getItem(key) {
      if (HALFWAY.includes(key)) {
        return halfway.get(key) ?? null;
      }
      const value = unsaved.get(key);
      if (value === undefined) {
        return read(key);
      }
      await storage.setItem(key, value).catch(() => {}); // Still works from here if it can't be saved now either.
      return value;
    },
    async setItem(key, value) {
      if (HALFWAY.includes(key)) {
        halfway.set(key, value);
        return;
      }
      unsaved.set(key, value);
      if (key === 'refreshToken') {
        refreshToken = value;
      }
      await saved.setItem(key, value);
      if (unsaved.get(key) === value) {
        unsaved.delete(key);
      }
    },
    async removeItem(key) {
      if (HALFWAY.includes(key)) {
        halfway.delete(key);
        return;
      }
      unsaved.delete(key);
      if (key === 'refreshToken') {
        refreshToken = null;
      }
      await saved.removeItem(key);
    },
  };

  return {
    storage,

    /**
     * Whether someone is signed in. The library saves `signInDetails` last, so
     * without it, saving the sign-in failed partway and it doesn't count.
     */
    async isComplete(): Promise<boolean> {
      return (await storage.getItem('accessToken')) !== null && (await storage.getItem('signInDetails')) !== null;
    },

    /** Everything that's saved, for putting it back. */
    async copy(): Promise<[string, string][]> {
      const found: [string, string][] = [];
      for (const key of SAVED) {
        const value = await storage.getItem(key);
        if (value !== null) {
          found.push([key, value]);
        }
      }
      return found;
    },

    /** Puts a copy back, as well as it can. */
    async putBack(copy: [string, string][]): Promise<void> {
      for (const [key, value] of copy) {
        await storage.setItem(key, value).catch(() => {});
      }
    },

    /** Removes everything. If some of it can't be, it removes the rest, then throws. */
    async clear(): Promise<void> {
      halfway.clear();
      const removed = await Promise.allSettled(SAVED.map((key) => storage.removeItem(key)));
      const failed = removed.find((result) => result.status === 'rejected');
      if (failed) {
        throw failed.reason;
      }
    },
  };
}
