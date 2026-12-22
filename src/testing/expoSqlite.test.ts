import { openDatabaseAsync } from 'expo-sqlite';

// `expo-sqlite` is mapped to the stand-in in `src/testing/expoSqlite.ts` by
// package.json's Jest config, so this checks the stand-in every test uses.

describe('the expo-sqlite stand-in', () => {
  it('creates a table, writes to it and reads it back', async () => {
    const db = await openDatabaseAsync('app.db');
    await db.execAsync('CREATE TABLE thing (id INTEGER PRIMARY KEY, name TEXT NOT NULL, size DOUBLE PRECISION)');

    await db.runAsync('INSERT INTO thing (id, name, size) VALUES (?, ?, ?)', [1, 'box', 2.5]);
    await db.runAsync('INSERT INTO thing (id, name, size) VALUES (?, ?, ?)', [2, 'bag', 1]);

    expect(await db.getAllAsync('SELECT * FROM thing ORDER BY id')).toEqual([
      { id: 1, name: 'box', size: 2.5 },
      { id: 2, name: 'bag', size: 1 },
    ]);
    expect(await db.getFirstAsync('SELECT name FROM thing WHERE id = ?', [2])).toEqual({ name: 'bag' });
  });

  it('gives null from getFirstAsync when there are no rows', async () => {
    const db = await openDatabaseAsync('app.db');
    await db.execAsync('CREATE TABLE thing (id INTEGER PRIMARY KEY)');

    expect(await db.getFirstAsync('SELECT * FROM thing')).toBeNull();
  });

  it('stores null parameters as null', async () => {
    const db = await openDatabaseAsync('app.db');
    await db.execAsync('CREATE TABLE thing (id INTEGER PRIMARY KEY, name TEXT)');

    await db.runAsync('INSERT INTO thing (id, name) VALUES (?, ?)', [1, null]);

    expect(await db.getFirstAsync('SELECT name, name IS NULL AS missing FROM thing')).toEqual({ name: null, missing: 1 });
  });

  it('opens a fresh, empty database each time', async () => {
    const first = await openDatabaseAsync('app.db');
    await first.execAsync('CREATE TABLE thing (id INTEGER PRIMARY KEY)');

    const second = await openDatabaseAsync('app.db');

    expect(await second.getAllAsync("SELECT name FROM sqlite_master WHERE type = 'table'")).toEqual([]);
  });

  it('keeps the writes of a transaction whose task succeeds', async () => {
    const db = await openDatabaseAsync('app.db');
    await db.execAsync('CREATE TABLE thing (id INTEGER PRIMARY KEY)');

    await db.withTransactionAsync(async () => {
      await db.runAsync('INSERT INTO thing (id) VALUES (?)', [1]);
      await db.runAsync('INSERT INTO thing (id) VALUES (?)', [2]);
    });

    expect(await db.getAllAsync('SELECT id FROM thing ORDER BY id')).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('undoes the writes of a transaction whose task fails, and throws again', async () => {
    const db = await openDatabaseAsync('app.db');
    await db.execAsync('CREATE TABLE thing (id INTEGER PRIMARY KEY)');
    await db.runAsync('INSERT INTO thing (id) VALUES (?)', [1]);

    await expect(
      db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM thing');
        throw new Error('stopped halfway');
      })
    ).rejects.toThrow('stopped halfway');

    expect(await db.getAllAsync('SELECT id FROM thing')).toEqual([{ id: 1 }]);
    // The transaction is over, so another one can start.
    await db.withTransactionAsync(async () => {
      await db.runAsync('INSERT INTO thing (id) VALUES (?)', [2]);
    });
    expect(await db.getAllAsync('SELECT id FROM thing ORDER BY id')).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('gives rows back as plain objects', async () => {
    const db = await openDatabaseAsync('app.db');
    await db.execAsync('CREATE TABLE thing (id INTEGER PRIMARY KEY)');
    await db.runAsync('INSERT INTO thing (id) VALUES (?)', [1]);

    const [row] = await db.getAllAsync<{ id: number }>('SELECT id FROM thing');
    const first = await db.getFirstAsync<{ id: number }>('SELECT id FROM thing');

    expect(Object.getPrototypeOf(row)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(first)).toBe(Object.prototype);
  });
});
