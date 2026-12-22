/**
 * A stand-in for `expo-sqlite` in tests, whose native code Jest can't load.
 * package.json's Jest config maps `expo-sqlite` here, so app code runs its
 * real SQL against Node's built-in SQLite. It covers only the part of the
 * API the app uses, with parameters as a list. App code never imports this
 * file, so it's never bundled.
 *
 * Each open is a fresh database in memory, so each test file starts empty.
 * Node prints an ExperimentalWarning for `node:sqlite` once per run.
 */
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';

// `node:sqlite` exists only with its `node:` prefix, and Jest's resolver
// doesn't know it, so it's loaded straight from Node.
const { DatabaseSync: Database } = process.getBuiltinModule('node:sqlite');

type Params = SQLInputValue[];

/** Node's rows have no prototype, so copy them into plain objects for `toEqual` and spreading. */
function plain<T>(row: unknown): T {
  return { ...(row as object) } as T;
}

export class SQLiteDatabase {
  constructor(private readonly db: DatabaseSync) {}

  async execAsync(source: string): Promise<void> {
    this.db.exec(source);
  }

  async runAsync(source: string, params: Params = []): Promise<{ lastInsertRowId: number; changes: number }> {
    const result = this.db.prepare(source).run(...params);
    return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
  }

  async getFirstAsync<T>(source: string, params: Params = []): Promise<T | null> {
    const row = this.db.prepare(source).get(...params);
    return row === undefined ? null : plain<T>(row);
  }

  async getAllAsync<T>(source: string, params: Params = []): Promise<T[]> {
    return this.db.prepare(source).all(...params).map((row) => plain<T>(row));
  }

  /** Commits when the task succeeds. When it fails, rolls back and throws again. */
  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.db.exec('BEGIN');
    try {
      await task();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  async closeAsync(): Promise<void> {
    this.db.close();
  }
}

export async function openDatabaseAsync(_databaseName: string): Promise<SQLiteDatabase> {
  // node:sqlite turns foreign keys on by default, but SQLite on the phone and
  // on web starts with them off. Start the same way, so a test catches the
  // app forgetting to turn them on.
  return new SQLiteDatabase(new Database(':memory:', { enableForeignKeyConstraints: false }));
}
