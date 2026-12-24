import { insertRows, read, write } from './database';
import type { Database, Row } from './database';
import { needsNoGear } from './gym';
import type { Gym } from './gym';

/**
 * Saves the gym, replacing any before it, stamped with the current time.
 * Repeats and equipment that needs no gear are dropped, since every gym has
 * the latter. An empty list is a real gym: one where only exercises needing no
 * gear can be done.
 */
export function saveGym(equipment: string[]): Promise<void> {
  const gym: Gym = {
    equipment: Array.from(new Set(equipment)).filter((type) => !needsNoGear(type)),
    updatedAt: new Date().toISOString(),
  };
  return write((db) => writeGym(db, gym));
}

/** Replaces the gym with this one, just as it is. */
export async function writeGym(db: Database, gym: Gym): Promise<void> {
  await deleteGym(db);
  await insertRows(db, 'gym', ['id', 'updated_at'], [{ id: 1, updated_at: gym.updatedAt }]);
  await insertRows(
    db,
    'gym_equipment',
    ['equipment', 'position'],
    gym.equipment.map((equipment, position) => ({ equipment, position }))
  );
}

/** Removes the gym, as if none had been set up. */
export function clearGym(): Promise<void> {
  return write(deleteGym);
}

async function deleteGym(db: Database): Promise<void> {
  await db.runAsync('DELETE FROM gym_equipment');
  await db.runAsync('DELETE FROM gym');
}

/**
 * The saved gym, or `null` when none is saved. Anything that can't be read
 * or doesn't fit also reads as `null`, never as part of a gym, so a broken
 * save means "not set up" and can't hide exercises by mistake.
 */
export async function getGym(): Promise<Gym | null> {
  try {
    return await read(async (db) => {
      const [gym] = await db.getAllAsync<Row>('SELECT * FROM gym');
      const rows = await db.getAllAsync<Row>('SELECT * FROM gym_equipment ORDER BY position');
      const equipment = rows.map((row) => row.equipment);
      if (typeof gym?.updated_at !== 'string' || !equipment.every((type) => typeof type === 'string')) {
        return null;
      }
      return { equipment, updatedAt: gym.updated_at };
    });
  } catch {
    return null;
  }
}
