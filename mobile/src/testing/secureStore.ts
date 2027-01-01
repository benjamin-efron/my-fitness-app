import * as SecureStore from 'expo-secure-store';

/** Helpers for tests to look inside the stand-in for the phone's secure storage, and to make it fail. */

type Action = 'read' | 'save' | 'remove';

// Only the stand-in in `__mocks__/` has this.
const { inside } = SecureStore as unknown as {
  inside: {
    items: Map<string, { value: string; options: unknown }>;
    shouldFail: (action: Action, key: string) => boolean;
    uses: string[];
  };
};

/** Everything saved, by its name without what comes before the last dot, such as `accessToken`. */
export function secureStoreContents(): Record<string, string> {
  return Object.fromEntries([...inside.items].map(([key, { value }]) => [key.slice(key.lastIndexOf('.') + 1), value]));
}

/** How something was saved. */
export function secureStoreOptions(key: string): unknown {
  return inside.items.get(key)?.options;
}

/** Every time the app used it, such as `read signIn.example.accessToken`. */
export function secureStoreUses(): string[] {
  return inside.uses;
}

/** Makes whatever this picks fail, until it's called again or `resetSecureStore`. The key has no prefix. */
export function failSecureStore(shouldFail: (action: Action, key: string) => boolean): void {
  inside.shouldFail = (action, key) => shouldFail(action, key.slice(key.lastIndexOf('.') + 1));
}

/** Makes it work again, keeping what's saved. */
export function fixSecureStore(): void {
  inside.shouldFail = () => false;
}

/** Empties it, and makes it work again. */
export function resetSecureStore(): void {
  inside.items.clear();
  inside.uses.length = 0;
  fixSecureStore();
}
