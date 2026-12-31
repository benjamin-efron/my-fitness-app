/** Where the sign-in is kept. */
export type TokenStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

/** The one error storage gives, so it can be told from Cognito's. It leaves the reason out, which might quote a token. */
export class StorageFailed extends Error {
  readonly name = 'StorageFailed';

  constructor(readonly action: 'read' | 'save' | 'remove') {
    super(`Couldn't ${action} the sign-in`);
  }
}

/** Does something with storage, and turns whatever goes wrong into a `StorageFailed`. */
export async function orStorageFailed<T>(action: StorageFailed['action'], work: () => T | Promise<T>): Promise<T> {
  try {
    return await work();
  } catch {
    throw new StorageFailed(action);
  }
}
