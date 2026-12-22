import type { SQLiteDatabase } from 'expo-sqlite';

import { withDatabase } from '@/data/database';

/**
 * Helpers for tests that need the database to do something the app never
 * makes it do: hold rows the app wouldn't save, or be slow or fail once.
 * Tests use the real database code over the `expo-sqlite` stand-in, so
 * every test file starts with an empty database.
 */

/** The open database, once every task before this one has finished. */
export function openedDatabase(): Promise<SQLiteDatabase> {
  return withDatabase(async (db) => db);
}

/** Runs raw SQL, for data the app would never save itself. */
export function sql(source: string): Promise<void> {
  return withDatabase((db) => db.execAsync(source));
}

type Method = 'runAsync' | 'getFirstAsync' | 'getAllAsync' | 'execAsync';

/**
 * Makes the database's next call of `method` wait until the returned
 * function is called, then run as usual. Everything queued after it waits
 * too, as it would behind a slow phone.
 */
export async function holdNext(method: Method): Promise<() => void> {
  const db = await openedDatabase();
  const original = db[method].bind(db) as (...args: unknown[]) => Promise<unknown>;
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  jest.spyOn(db, method).mockImplementationOnce((async (...args: unknown[]) => {
    await released;
    return original(...args);
  }) as never);
  return release;
}

/** Makes the database's next call of `method` fail. */
export async function failNext(method: Method, error = new Error('disk error')): Promise<void> {
  const db = await openedDatabase();
  jest.spyOn(db, method).mockRejectedValueOnce(error);
}

/** Replaces a table with one of an older shape, holding one row, as an older version of the app could have left it. */
export async function replaceWithOlderShape(table: string): Promise<void> {
  await withDatabase(async (db) => {
    await db.execAsync('PRAGMA foreign_keys = OFF');
    await db.execAsync(`DROP TABLE ${table}; CREATE TABLE ${table} (data TEXT); INSERT INTO ${table} VALUES ('{}')`);
    await db.execAsync('PRAGMA foreign_keys = ON');
  });
}
