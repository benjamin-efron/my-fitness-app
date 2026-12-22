import type { SQLiteDatabase } from 'expo-sqlite';

import { withDatabase } from './database';
import { needsNoGear } from './gym';
import type { Gym } from './gym';

/**
 * Saves the gym in the `gym` and `gym_equipment` tables, replacing any
 * before it, stamped with the current time. Repeats and equipment that needs
 * no gear are dropped, since every gym has the latter. An empty list is a
 * real gym: one where only exercises needing no gear can be done.
 */
export function saveGym(equipment: string[]): Promise<void> {
  const gym: Gym = {
    equipment: Array.from(new Set(equipment)).filter((type) => !needsNoGear(type)),
    updatedAt: new Date().toISOString(),
  };
  return withDatabase((db) => db.withTransactionAsync(() => writeGym(db, gym)));
}

/**
 * Replaces the saved gym with exactly `gym`, time included. Run it inside a
 * transaction.
 */
export async function writeGym(db: SQLiteDatabase, gym: Gym): Promise<void> {
  // The cascade takes the old equipment with it.
  await db.runAsync('DELETE FROM gym');
  await db.runAsync('INSERT INTO gym (id, updated_at) VALUES (?, ?)', [1, gym.updatedAt]);
  for (const [position, equipment] of gym.equipment.entries()) {
    await db.runAsync('INSERT INTO gym_equipment (gym_id, position, equipment) VALUES (?, ?, ?)', [1, position, equipment]);
  }
}

/**
 * The saved gym, or `null` when none is saved. Anything that can't be read
 * or doesn't fit, including tables of an older shape, also reads as `null`,
 * never as part of a gym, so a broken save means "not set up" and can't
 * hide exercises by mistake.
 */
export function getGym(): Promise<Gym | null> {
  return withDatabase(async (db) => {
    try {
      return await readSavedGym(db);
    } catch {
      return null;
    }
  });
}

/** The saved gym as the app reads it. Throws when its tables can't be queried. */
export async function readSavedGym(db: SQLiteDatabase): Promise<Gym | null> {
  const row = await db.getFirstAsync<{ updated_at: unknown }>('SELECT updated_at FROM gym WHERE id = 1');
  if (row === null) {
    return null;
  }
  const equipment = await db.getAllAsync<{ equipment: unknown }>(
    'SELECT equipment FROM gym_equipment WHERE gym_id = 1 ORDER BY position'
  );
  return readGym({ equipment: equipment.map((entry) => entry.equipment), updatedAt: row.updated_at });
}

function readGym(value: unknown): Gym | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const { equipment, updatedAt } = value as Record<string, unknown>;
  if (!Array.isArray(equipment) || !equipment.every((type) => typeof type === 'string')) {
    return null;
  }
  if (typeof updatedAt !== 'string') {
    return null;
  }
  return { equipment: Array.from(new Set(equipment as string[])), updatedAt };
}
