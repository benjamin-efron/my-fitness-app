/**
 * Stands in for `expo-secure-store` in every test, since Jest can't run its
 * native code. It keeps things in memory, and refuses the names the real one
 * does. `src/testing/secureStore.ts` can look inside it, and make it fail.
 */

export type Action = 'read' | 'save' | 'remove';

export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 6;

/** What's inside, for `src/testing/secureStore.ts`. The app never sees this. */
export const inside = {
  items: new Map<string, { value: string; options: unknown }>(),
  shouldFail: (_action: Action, _key: string): boolean => false,
  /** Every time the app used it. */
  uses: [] as string[],
};

function use(action: Action, key: string): void {
  if (!/^[\w.-]+$/.test(key)) {
    throw new Error('Invalid key provided to SecureStore.');
  }
  inside.uses.push(`${action} ${key}`);
  if (inside.shouldFail(action, key)) {
    throw new Error('User interaction is not allowed.');
  }
}

export async function getItemAsync(key: string): Promise<string | null> {
  use('read', key);
  return inside.items.get(key)?.value ?? null;
}

export async function setItemAsync(key: string, value: string, options: unknown = {}): Promise<void> {
  use('save', key);
  inside.items.set(key, { value, options });
}

export async function deleteItemAsync(key: string): Promise<void> {
  use('remove', key);
  inside.items.delete(key);
}
