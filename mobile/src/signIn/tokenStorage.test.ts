import * as SecureStore from 'expo-secure-store';

import { tokenStorage } from './tokenStorage';
import { failSecureStore, resetSecureStore, secureStoreOptions } from '@/testing/secureStore';

afterEach(resetSecureStore);

describe('tokenStorage', () => {
  it("keeps what's saved, only on this phone and only while it's unlocked", async () => {
    await tokenStorage.setItem('signIn.example.accessToken', 'a token');

    expect(await tokenStorage.getItem('signIn.example.accessToken')).toBe('a token');
    expect(secureStoreOptions('signIn.example.accessToken')).toEqual({
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });

    await tokenStorage.removeItem('signIn.example.accessToken');
    expect(await tokenStorage.getItem('signIn.example.accessToken')).toBeNull();
  });

  it("gives nothing for what isn't there", async () => {
    expect(await tokenStorage.getItem('signIn.example.accessToken')).toBeNull();
  });

  it('says that storage failed, whatever the reason', async () => {
    failSecureStore(() => true);

    await expect(tokenStorage.getItem('a')).rejects.toMatchObject({ name: 'StorageFailed', action: 'read' });
    await expect(tokenStorage.setItem('a', 'secret')).rejects.toMatchObject({ name: 'StorageFailed', action: 'save' });
    await expect(tokenStorage.removeItem('a')).rejects.toMatchObject({ name: 'StorageFailed', action: 'remove' });

    resetSecureStore();
    // The real one refuses this name.
    await expect(tokenStorage.setItem('sam@example.com', 'secret')).rejects.toMatchObject({ name: 'StorageFailed' });
  });
});
