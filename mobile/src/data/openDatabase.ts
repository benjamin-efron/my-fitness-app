import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA } from './schema';

const NAME = 'fitness.db';

/** Opens the database, with every table the app needs. Only `database.ts` should use this. */
export async function openDatabase(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(NAME);
  try {
    await db.execAsync(SCHEMA);
  } catch (error) {
    // Left open, it couldn't be deleted, and clearing everything is how to fix this.
    await db.closeAsync();
    throw error;
  }
  return db;
}

/** Deletes the database, which has to be closed. */
export async function deleteDatabase(): Promise<void> {
  await deleteDatabaseAsync(NAME);
}
