import type { SQLiteDatabase } from 'expo-sqlite';

import { deleteDatabase, openDatabase } from './openDatabase';

/**
 * The only way to the database, where the app saves everything. It keeps one
 * connection, and one queue that every read and write waits in.
 *
 * Never call `read`, `write` or anything that uses them inside a task, such as
 * `getProgram()`: it would wait for the task it's in, and never finish. Use
 * the `db` the task is given.
 *
 * SQL has to work on Postgres too. Number placeholders `$1`, `$2` in the order
 * they first appear, and use nothing only SQLite has. See `schema.ts`.
 */

/** What a task can do. Transactions are left out, since `write` already is one. */
export type Database = Pick<SQLiteDatabase, 'getAllAsync' | 'runAsync'>;

/** A row as it's read. A damaged one can hold anything, so check each value. */
export type Row = Record<string, unknown>;

/** SQLite can hold text in a number column, so numbers read from a row need checking too. */
export function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isOptionalNumber(value: unknown): value is number | null {
  return value === null || isNumber(value);
}

let connection: Promise<SQLiteDatabase> | null = null;

function connect(): Promise<SQLiteDatabase> {
  connection ??= openDatabase().catch((error: unknown) => {
    // Forgotten, so the next task tries again.
    connection = null;
    throw error;
  });
  return connection;
}

/**
 * Screens save after every tap without waiting, so without this a slow save
 * could land after the discard that followed it and bring the workout back.
 * It also keeps anything else out of the middle of a transaction.
 */
let queue: Promise<unknown> = Promise.resolve();

function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.catch(() => undefined);
  return result;
}

/** Runs `task` after everything asked for before it. */
export function read<T>(task: (db: Database) => Promise<T>): Promise<T> {
  return inOrder(async () => task(await connect()));
}

/** The same, in a transaction: if `task` throws, nothing it did is kept. */
export function write<T>(task: (db: Database) => Promise<T>): Promise<T> {
  return inOrder(async () => {
    const db = await connect();
    let result: T;
    await db.withTransactionAsync(async () => {
      result = await task(db);
    });
    return result!;
  });
}

/**
 * Inserts every row with one statement. With no rows, it only checks that the
 * table has these columns, so a save fails on a table from an older version
 * whether or not it has anything to put there.
 */
export async function insertRows<Column extends string>(
  db: Database,
  table: string,
  columns: readonly Column[],
  rows: Record<Column, string | number | null>[]
): Promise<void> {
  if (rows.length === 0) {
    await db.getAllAsync(`SELECT ${columns.join(', ')} FROM ${table} WHERE 1 = 0`);
    return;
  }
  const values = rows.flatMap((row) => columns.map((column) => row[column]));
  const groups = rows.map((_, row) => `(${columns.map((_, column) => `$${row * columns.length + column + 1}`).join(', ')})`);
  await db.runAsync(`INSERT INTO ${table} (${columns.join(', ')}) VALUES ${groups.join(', ')}`, values);
}

/** Whether a query failed because a table is from an older version, rather than because storage did. */
export function isOutdated(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const { message, cause } = error as { message?: unknown; cause?: unknown };
  // iOS puts its own words around SQLite's, or SQLite's in `cause`.
  return /no such column|has no column named|no such table/.test(String(message)) || isOutdated(cause);
}

/** Deletes the database. The next `read` or `write` starts a new one. */
export function deleteEverything(): Promise<void> {
  return inOrder(async () => {
    // Opened first because iOS can't delete a database that was never made.
    // One that can't be opened still has to go.
    const db = await connect().catch(() => null);
    await db?.closeAsync();
    // Before deleting, which can fail: the closed connection is no use either way.
    connection = null;
    await deleteDatabase();
  });
}
