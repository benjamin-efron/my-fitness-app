import { getRandomValues } from 'expo-crypto';

import { prepareSecureRandom } from './secureRandom';

jest.mock('expo-crypto', () => ({ getRandomValues: jest.fn((array) => array.fill(7)) }));

const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

function setCrypto(value: unknown) {
  Object.defineProperty(globalThis, 'crypto', { value, configurable: true, writable: true });
}

afterEach(() => {
  if (original) {
    Object.defineProperty(globalThis, 'crypto', original);
  } else {
    delete (globalThis as { crypto?: unknown }).crypto;
  }
  jest.mocked(getRandomValues).mockClear();
});

describe('prepareSecureRandom', () => {
  it("uses expo-crypto when there's nothing", () => {
    setCrypto(undefined);

    prepareSecureRandom();

    expect(globalThis.crypto.getRandomValues(new Uint8Array(2))).toEqual(new Uint8Array([7, 7]));
  });

  it("leaves the one that's there alone", () => {
    const own = jest.fn((array) => array);
    setCrypto({ getRandomValues: own });

    prepareSecureRandom();

    expect(globalThis.crypto.getRandomValues).toBe(own);
    expect(getRandomValues).not.toHaveBeenCalled();
  });

  it('keeps the rest of crypto', () => {
    const subtle = {};
    setCrypto({ subtle });

    prepareSecureRandom();

    expect(globalThis.crypto.subtle).toBe(subtle);
    expect(globalThis.crypto.getRandomValues(new Uint8Array(1))).toEqual(new Uint8Array([7]));
  });

  it("says so when secure random numbers can't be made", () => {
    setCrypto(undefined);
    jest.mocked(getRandomValues).mockImplementationOnce(() => {
      throw new Error('no entropy');
    });

    expect(prepareSecureRandom).toThrow(expect.objectContaining({ name: 'NoSecureRandom' }));
  });
});
