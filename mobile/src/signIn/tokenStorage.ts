import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';

import { orStorageFailed } from './storage';
import type { TokenStorage } from './storage';

/** The iPhone's secure storage. It can't be read while the phone is locked, and isn't copied to another phone. */
export const tokenStorage: TokenStorage = {
  getItem: (key) => orStorageFailed('read', () => getItemAsync(key)),
  setItem: (key, value) =>
    orStorageFailed('save', () => setItemAsync(key, value, { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY })),
  removeItem: (key) => orStorageFailed('remove', () => deleteItemAsync(key)),
};
