import { getRandomValues } from 'expo-crypto';

/** The phone can't make secure random numbers, so nobody can prove their password safely. */
export class NoSecureRandom extends Error {
  readonly name = 'NoSecureRandom';
}

/**
 * Gives the Cognito library the secure random numbers it looks for in
 * `crypto`, which React Native lacks. Never use expo-crypto's `getRandomBytes`
 * for this: it can fall back to `Math.random`. Throws if there are none, before
 * anything is sent.
 */
export function prepareSecureRandom(): void {
  try {
    const existing: Partial<Crypto> | undefined = globalThis.crypto;
    if (!existing) {
      Object.defineProperty(globalThis, 'crypto', { value: { getRandomValues }, configurable: true, writable: true });
    } else if (!existing.getRandomValues) {
      existing.getRandomValues = getRandomValues as Crypto['getRandomValues'];
    }
    globalThis.crypto.getRandomValues(new Uint8Array(1));
  } catch {
    throw new NoSecureRandom('No secure random numbers');
  }
}
