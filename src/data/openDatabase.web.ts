import { openDatabaseAsync } from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA } from './schema';
import type { SavedData } from '@/testing/savedData';

/**
 * Replaces `openDatabase.ts` in a browser, which only screenshots and
 * prototypes use. Every page load starts with a new database, holding whatever
 * they left under `sampleData` in the browser's storage.
 */

// Once per page load, or clearing everything would bring the sample data back.
let filled = false;

export async function openDatabase(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(':memory:');
  try {
    await db.execAsync(SCHEMA);
    if (!filled) {
      await fill(db);
      filled = true;
    }
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
  return db;
}

async function fill(db: SQLiteDatabase): Promise<void> {
  const sampleData = localStorage.getItem('sampleData');
  if (sampleData === null) {
    return;
  }
  // Loaded only now, since it uses the files that save each kind of data, which use this one.
  const { fillDatabase } = await import('@/testing/savedData');
  const data: SavedData = JSON.parse(sampleData);
  await db.withTransactionAsync(() => fillDatabase(db, data));
}

/** Nothing to delete: closing a database that's only in memory is the end of it. */
export async function deleteDatabase(): Promise<void> {}
