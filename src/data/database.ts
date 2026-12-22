import { openDatabaseAsync } from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * The one SQLite database everything the app saves lives in, and the queue
 * every read and write goes through.
 *
 * The SQL is plain enough for Postgres to accept too, so the tables can move
 * to a server later: no JSON columns, `AUTOINCREMENT`, `STRICT` tables or
 * `INSERT OR REPLACE`. Housekeeping that will never move, such as `PRAGMA`
 * and reading `sqlite_master`, is fine.
 *
 * There are no migrations. A table an older version made with other columns
 * is left as it is, queries on it fail, and the debug tools clear it.
 */

/** Every table, parents before the tables that refer to them. */
const SCHEMA: readonly { name: string; sql: string }[] = [
  {
    name: 'gym',
    sql: `CREATE TABLE IF NOT EXISTS gym (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
)`,
  },
  {
    name: 'gym_equipment',
    sql: `CREATE TABLE IF NOT EXISTS gym_equipment (
  gym_id INTEGER NOT NULL REFERENCES gym (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  equipment TEXT NOT NULL,
  PRIMARY KEY (gym_id, equipment)
)`,
  },
  {
    name: 'calibration',
    sql: `CREATE TABLE IF NOT EXISTS calibration (
  exercise_id TEXT PRIMARY KEY,
  reps_completed INTEGER NOT NULL,
  weight_used DOUBLE PRECISION,
  time_kind TEXT NOT NULL,
  time_seconds DOUBLE PRECISION,
  time_bucket TEXT,
  effort INTEGER NOT NULL,
  notes TEXT NOT NULL,
  calibrated_at TEXT NOT NULL,
  CHECK (
    (time_kind = 'precise' AND time_seconds IS NOT NULL AND time_bucket IS NULL)
    OR (time_kind = 'approximate' AND time_bucket IS NOT NULL AND time_seconds IS NULL)
  )
)`,
  },
  {
    name: 'program',
    sql: `CREATE TABLE IF NOT EXISTS program (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
)`,
  },
  {
    name: 'program_exercise',
    sql: `CREATE TABLE IF NOT EXISTS program_exercise (
  program_id INTEGER NOT NULL REFERENCES program (id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  weekly_sets INTEGER NOT NULL,
  reps INTEGER,
  weight DOUBLE PRECISION,
  rest_seconds INTEGER NOT NULL,
  PRIMARY KEY (program_id, exercise_id)
)`,
  },
  {
    name: 'program_day',
    sql: `CREATE TABLE IF NOT EXISTS program_day (
  program_id INTEGER NOT NULL REFERENCES program (id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  PRIMARY KEY (program_id, day_number)
)`,
  },
  {
    name: 'program_day_exercise',
    sql: `CREATE TABLE IF NOT EXISTS program_day_exercise (
  program_id INTEGER NOT NULL,
  day_number INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  sets INTEGER NOT NULL,
  PRIMARY KEY (program_id, day_number, exercise_id),
  FOREIGN KEY (program_id, day_number) REFERENCES program_day (program_id, day_number) ON DELETE CASCADE,
  FOREIGN KEY (program_id, exercise_id) REFERENCES program_exercise (program_id, exercise_id) ON DELETE CASCADE
)`,
  },
  {
    name: 'program_warmup',
    sql: `CREATE TABLE IF NOT EXISTS program_warmup (
  program_id INTEGER NOT NULL REFERENCES program (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  PRIMARY KEY (program_id, position)
)`,
  },
  {
    name: 'workout',
    sql: `CREATE TABLE IF NOT EXISTS workout (
  id INTEGER PRIMARY KEY,
  day_number INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT
)`,
  },
  {
    name: 'workout_exercise',
    sql: `CREATE TABLE IF NOT EXISTS workout_exercise (
  workout_id INTEGER NOT NULL REFERENCES workout (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  name TEXT NOT NULL,
  planned_sets INTEGER NOT NULL,
  planned_reps INTEGER,
  planned_weight DOUBLE PRECISION,
  PRIMARY KEY (workout_id, position)
)`,
  },
  {
    name: 'workout_set',
    sql: `CREATE TABLE IF NOT EXISTS workout_set (
  workout_id INTEGER NOT NULL,
  exercise_position INTEGER NOT NULL,
  position INTEGER NOT NULL,
  reps INTEGER,
  weight DOUBLE PRECISION,
  done BOOLEAN NOT NULL,
  PRIMARY KEY (workout_id, exercise_position, position),
  FOREIGN KEY (workout_id, exercise_position) REFERENCES workout_exercise (workout_id, position) ON DELETE CASCADE
)`,
  },
];

/** The app's tables, parents first. */
export const TABLE_NAMES: readonly string[] = SCHEMA.map((table) => table.name);

/**
 * Creates any of the app's tables that don't exist yet. Each runs on its
 * own, and one that fails is skipped, so the app still opens. One that
 * exists with other columns is left as it is.
 */
export async function createTables(db: SQLiteDatabase, names: readonly string[] = TABLE_NAMES): Promise<void> {
  for (const table of SCHEMA) {
    if (!names.includes(table.name)) {
      continue;
    }
    try {
      await db.execAsync(table.sql);
    } catch (error) {
      console.warn(`Couldn't create the ${table.name} table`, error);
    }
  }
}

/**
 * Drops the named tables, children first, and creates them again empty, so a
 * table of an older shape is replaced. Name a parent's children with it.
 */
export async function recreateTables(db: SQLiteDatabase, names: readonly string[]): Promise<void> {
  for (const table of [...SCHEMA].reverse()) {
    if (names.includes(table.name)) {
      await db.execAsync(`DROP TABLE IF EXISTS ${table.name}`);
    }
  }
  await createTables(db, names);
}

/**
 * Drops every table in the database, including ones no kind owns, and
 * creates the app's tables again empty. Foreign keys are off while
 * dropping, since SQLite checks them when a parent is dropped, so it must
 * run outside a transaction, where that setting has an effect.
 */
export async function dropEveryTable(db: SQLiteDatabase): Promise<void> {
  const tables = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
  );
  await db.execAsync('PRAGMA foreign_keys = OFF');
  try {
    for (const { name } of tables) {
      await db.execAsync(`DROP TABLE IF EXISTS "${name.replaceAll('"', '""')}"`);
    }
  } finally {
    await db.execAsync('PRAGMA foreign_keys = ON');
  }
  await createTables(db);
}

let opening: Promise<SQLiteDatabase> | null = null;

/**
 * Opens the database the first time it's needed, never at import: the web
 * build is rendered ahead of time in Node, where there's no database.
 */
function database(): Promise<SQLiteDatabase> {
  if (!opening) {
    opening = (async () => {
      const db = await openDatabaseAsync('app.db');
      // Has no effect inside a transaction, so it's set once here, outside any.
      await db.execAsync('PRAGMA foreign_keys = ON');
      await createTables(db);
      return db;
    })();
    // A failed open is tried again by the next task.
    opening.catch(() => {
      opening = null;
    });
  }
  return opening;
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs `task` on the database once every task asked for before it has
 * finished, and gives back its result. Every read and write in the app goes
 * through here. The workout screen and the Program screens save without
 * waiting, and `withTransactionAsync` isn't exclusive, so without this a
 * save could land inside another's transaction, or a slow save could land
 * after a finish or a clear and bring old data back.
 *
 * The task is queued straight away, before anything is awaited. Only the
 * functions a storage module exports call this. Helpers they share take the
 * `db` instead, since a task that queued another would wait on itself.
 */
export function withDatabase<T>(task: (db: SQLiteDatabase) => Promise<T>): Promise<T> {
  const run = async () => task(await database());
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}
