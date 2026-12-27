import { SQLiteDatabase } from 'expo-sqlite';

import { read } from '@/data/database';

/** Helpers for tests to look at, damage and break the database behind the app's back. */

/** Runs one statement on the database, such as to damage what's saved. */
export async function runSql(sql: string): Promise<void> {
  // Not in a transaction, since SQLite ignores `PRAGMA foreign_keys` in one.
  await read((db) => db.runAsync(sql));
}

/** Takes a column away, as if an older version without it had made the table. */
export function makeOutdated(table: string, missing: string): Promise<void> {
  return runSql(`ALTER TABLE ${table} DROP COLUMN ${missing}`);
}

/** Every row of a table, just as it's saved. */
export function rowsOf(table: string): Promise<Record<string, unknown>[]> {
  return read((db) => db.getAllAsync(`SELECT * FROM ${table}`));
}

/** Fails every statement that starts with `start`, until `jest.restoreAllMocks()`. The rest still run. */
export function failStatements(start: string) {
  const run = SQLiteDatabase.prototype.runAsync;
  function runUnlessFailing(this: SQLiteDatabase, sql: string, params: never) {
    return sql.startsWith(start) ? Promise.reject(new Error('disk full')) : run.call(this, sql, params);
  }
  return jest.spyOn(SQLiteDatabase.prototype, 'runAsync').mockImplementation(runUnlessFailing as never);
}

/**
 * Holds the next call to one of the database's methods until `release` is
 * called: `withTransactionAsync` for a save, or `getAllAsync` for a read.
 * `reached` resolves once it's being held.
 */
export function holdNext(method: 'withTransactionAsync' | 'getAllAsync') {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let reach = () => {};
  const reached = new Promise<void>((resolve) => (reach = resolve));
  const real = SQLiteDatabase.prototype[method] as (...args: unknown[]) => Promise<unknown>;
  const spy = jest.spyOn(SQLiteDatabase.prototype, method);
  spy.mockImplementationOnce(async function (this: SQLiteDatabase, ...args: unknown[]) {
    reach();
    await held;
    return real.apply(this, args);
  } as never);
  return { release: () => release(), reached, spy };
}
