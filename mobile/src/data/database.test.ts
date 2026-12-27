import { SQLiteDatabase } from 'expo-sqlite';
import * as SQLite from 'expo-sqlite';

import { deleteEverything, insertRows, isOutdated, read, write } from './database';
import type { Database } from './database';

type Note = { id: number; body: string | null };

/** A table the app doesn't have, so these tests don't depend on the ones it does. */
const makeNotes = () =>
  write((db) => db.runAsync('CREATE TABLE IF NOT EXISTS note (id INTEGER NOT NULL PRIMARY KEY, body TEXT)'));
const addNote = (id: number, body: string | null = null) => (db: Database) => insertRows(db, 'note', ['id', 'body'], [{ id, body }]);
const readNotes = (db: Database) => db.getAllAsync<Note>('SELECT id, body FROM note ORDER BY id');
const noteIds = async () => (await read(readNotes)).map((note) => note.id);

const slowly = () => new Promise((resolve) => setTimeout(resolve, 20));

/** The app's code loaded from scratch, as when it starts, over the same files. */
function startApp() {
  let started!: typeof import('./database');
  jest.isolateModules(() => {
    jest.doMock('expo-sqlite', () => SQLite);
    started = jest.requireActual('./database');
  });
  return started;
}

beforeEach(makeNotes);

afterEach(async () => {
  jest.restoreAllMocks();
  await deleteEverything();
});

it('the stand-in for expo-sqlite reads back what was inserted with numbered placeholders', async () => {
  const db = await SQLite.openDatabaseAsync('other.db');
  await db.execAsync('CREATE TABLE pair (first TEXT, second DOUBLE PRECISION)');
  await db.runAsync('INSERT INTO pair (first, second) VALUES ($1, $2)', ['one', 2.5]);

  expect(await db.getAllAsync('SELECT * FROM pair')).toEqual([{ first: 'one', second: 2.5 }]);
  await db.closeAsync();
});

describe('write', () => {
  it('keeps nothing from a write that fails partway', async () => {
    await write(addNote(1));

    await expect(
      write(async (db) => {
        await db.runAsync('DELETE FROM note');
        await addNote(2)(db);
        throw new Error('stopped');
      })
    ).rejects.toThrow('stopped');

    expect(await noteIds()).toEqual([1]);
  });

  it("gives a failed write's error to whoever asked for it", async () => {
    await write(addNote(1));

    await expect(write(addNote(1))).rejects.toThrow(/UNIQUE constraint failed/);
  });

  it('gives back what the task returns', async () => {
    expect(await write(async () => 'done')).toBe('done');
  });
});

describe('the queue', () => {
  it("runs reads and writes in the order they're asked for, when an earlier one is slow", async () => {
    const slow = write(async (db) => {
      await slowly();
      await addNote(1)(db);
    });
    const firstRead = noteIds();
    const second = write((db) => db.runAsync('DELETE FROM note'));
    const secondRead = noteIds();

    expect(await firstRead).toEqual([1]);
    expect(await secondRead).toEqual([]);
    await Promise.all([slow, second]);
  });

  it('carries on after one fails', async () => {
    const failed = write(async () => {
      throw new Error('stopped');
    });
    const failedRead = read((db) => db.getAllAsync('SELECT * FROM nowhere'));
    const next = write(addNote(1));

    await expect(failed).rejects.toThrow('stopped');
    await expect(failedRead).rejects.toThrow('no such table');
    await next;
    expect(await noteIds()).toEqual([1]);
  });
});

describe('opening', () => {
  it("tries to open the database again after it couldn't be opened", async () => {
    await deleteEverything();
    jest.spyOn(SQLite, 'openDatabaseAsync').mockRejectedValueOnce(new Error('disk error'));

    await expect(makeNotes()).rejects.toThrow('disk error');

    await makeNotes();
    expect(await noteIds()).toEqual([]);
  });

  it('still has what was saved after the database is closed and opened again', async () => {
    await deleteEverything();
    const first = startApp();
    await first.write((db) => insertRows(db, 'gym', ['id', 'updated_at'], [{ id: 1, updated_at: 'kept' }]));
    await first.read((db) => (db as SQLiteDatabase).closeAsync());

    const second = startApp();

    expect(await second.read((db) => db.getAllAsync('SELECT * FROM gym'))).toEqual([{ id: 1, updated_at: 'kept' }]);
    await second.deleteEverything();
  });
});

describe('insertRows', () => {
  it('inserts several rows in one statement, and none with no rows', async () => {
    const run = jest.spyOn(SQLiteDatabase.prototype, 'runAsync');

    await write((db) =>
      insertRows(db, 'note', ['id', 'body'], [
        { id: 1, body: 'one' },
        { id: 2, body: null },
      ])
    );
    expect(run).toHaveBeenCalledTimes(1);

    await write((db) => insertRows(db, 'note', ['id', 'body'], []));
    expect(run).toHaveBeenCalledTimes(1);

    expect(await read(readNotes)).toEqual([
      { id: 1, body: 'one' },
      { id: 2, body: null },
    ]);
  });
});

describe('deleteEverything', () => {
  it("deletes everything, including a table the app doesn't know, and can save again straight away", async () => {
    await write(addNote(1));
    await write((db) => insertRows(db, 'gym', ['id', 'updated_at'], [{ id: 1, updated_at: 'now' }]));

    await deleteEverything();

    await expect(read(readNotes)).rejects.toThrow('no such table');
    expect(await read((db) => db.getAllAsync('SELECT * FROM gym'))).toEqual([]);
    await write((db) => insertRows(db, 'gym', ['id', 'updated_at'], [{ id: 1, updated_at: 'later' }]));
    expect(await read((db) => db.getAllAsync('SELECT * FROM gym'))).toEqual([{ id: 1, updated_at: 'later' }]);
  });

  it("deletes everything when the tables can't be created", async () => {
    await write(addNote(1));
    await deleteEverything();
    // Something else in the file already has a table's name, so creating the tables fails.
    const db = await SQLite.openDatabaseAsync('fitness.db');
    await db.execAsync('CREATE TABLE note (id INTEGER); CREATE INDEX gym ON note (id)');
    await db.closeAsync();
    await expect(noteIds()).rejects.toThrow('gym');

    await deleteEverything();

    await makeNotes();
    expect(await noteIds()).toEqual([]);
  });

  it("deletes everything in turn: a slow save asked for before it can't bring data back, and one asked for straight after it is kept", async () => {
    const slow = write(async (db) => {
      await slowly();
      await addNote(1)(db);
    });
    const deleted = deleteEverything();
    const made = makeNotes();
    const after = write(addNote(2));

    await Promise.all([slow, deleted, made, after]);

    expect(await noteIds()).toEqual([2]);
  });

  it('still reads and saves after deleting everything fails', async () => {
    await write(addNote(1));
    jest.spyOn(SQLite, 'deleteDatabaseAsync').mockRejectedValueOnce(new Error('disk error'));

    await expect(deleteEverything()).rejects.toThrow('disk error');

    await write(addNote(2));
    expect(await noteIds()).toEqual([1, 2]);
  });
});

describe('isOutdated', () => {
  const errorFrom = (task: Promise<unknown>) => task.then(() => null, (error: unknown) => error);

  it('knows an outdated table from any other failure', async () => {
    const missingWhenReading = await errorFrom(read((db) => db.getAllAsync('SELECT mood FROM note')));
    const missingWhenInserting = await errorFrom(write((db) => insertRows(db, 'note', ['id', 'mood'], [{ id: 1, mood: 'good' }])));

    expect(isOutdated(missingWhenReading)).toBe(true);
    expect(isOutdated(missingWhenInserting)).toBe(true);
    expect(isOutdated(new Error('Error code 10: disk I/O error'))).toBe(false);
  });

  it("finds SQLite's words inside iOS's own", () => {
    const words = 'Error code 1: no such column: mood';
    expect(isOutdated(new Error(`Calling the 'prepareAsync' function has failed\n→ Caused by: ${words}`))).toBe(true);
    expect(isOutdated(new Error('Calling the function has failed', { cause: new Error(words) }))).toBe(true);
    expect(isOutdated('no such column')).toBe(false);
  });
});
