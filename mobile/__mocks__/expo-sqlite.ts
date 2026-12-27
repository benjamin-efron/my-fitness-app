import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';

/**
 * Stands in for `expo-sqlite` in every test, since Jest can't run its native
 * code. It runs the real SQL on Node's own SQLite, and has only what the app
 * uses. Where Node and iOS differ, it does what iOS does.
 */

/** Every database by name, like files on the phone: closing one keeps it, and deleting it doesn't. */
const files = new Map<string, DatabaseSync>();
const openConnections = new Set<SQLiteDatabase>();

/** Node binds `$1` by name, and the app passes values in order. */
function named(params: SQLInputValue[]): Record<string, SQLInputValue> {
  return Object.fromEntries(params.map((value, index) => [`$${index + 1}`, value]));
}

export class SQLiteDatabase {
  constructor(readonly databasePath: string) {
    openConnections.add(this);
  }

  private file(): DatabaseSync {
    const file = files.get(this.databasePath);
    if (!file || !openConnections.has(this)) {
      throw new Error('Access to closed resource');
    }
    return file;
  }

  async execAsync(sql: string): Promise<void> {
    this.file().exec(sql);
  }

  async runAsync(sql: string, params: SQLInputValue[] = []) {
    const { changes, lastInsertRowid } = this.file().prepare(sql).run(named(params));
    return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
  }

  async getAllAsync<T>(sql: string, params: SQLInputValue[] = []): Promise<T[]> {
    const rows = this.file().prepare(sql).all(named(params));
    return rows.map((row) => ({ ...row }) as T);
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    try {
      await this.execAsync('BEGIN');
      await task();
      await this.execAsync('COMMIT');
    } catch (error) {
      try {
        await this.execAsync('ROLLBACK');
      } catch {
        // The first error says what went wrong.
      }
      throw error;
    }
  }

  async closeAsync(): Promise<void> {
    this.file();
    openConnections.delete(this);
  }
}

export async function openDatabaseAsync(name: string): Promise<SQLiteDatabase> {
  if (!files.has(name)) {
    files.set(name, new DatabaseSync(':memory:'));
  }
  return new SQLiteDatabase(name);
}

export async function deleteDatabaseAsync(name: string): Promise<void> {
  if ([...openConnections].some((connection) => connection.databasePath === name)) {
    throw new Error(`Unable to delete database '${name}' that is currently open. Close it first.`);
  }
  if (!files.has(name)) {
    throw new Error(`Database '${name}' not found`);
  }
  files.get(name)?.close();
  files.delete(name);
}
