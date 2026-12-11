import AsyncStorage from '@react-native-async-storage/async-storage';

import { needsNoGear } from './gym';
import type { Gym } from './gym';

const GYM_KEY = 'gym';

/**
 * Saves the gym under the `gym` key, replacing any before it, stamped with
 * the current time. Repeats and equipment that needs no gear are dropped,
 * since every gym has the latter. An empty list is a real gym: one where
 * only exercises needing no gear can be done.
 */
export async function saveGym(equipment: string[]): Promise<void> {
  const gym: Gym = {
    equipment: Array.from(new Set(equipment)).filter((type) => !needsNoGear(type)),
    updatedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(GYM_KEY, JSON.stringify(gym));
}

/**
 * The saved gym, or `null` when none is saved. Anything that can't be read
 * or doesn't fit also reads as `null`, never as part of a gym, so a broken
 * save means "not set up" and can't hide exercises by mistake.
 */
export async function getGym(): Promise<Gym | null> {
  try {
    const raw = await AsyncStorage.getItem(GYM_KEY);
    return raw === null ? null : readGym(JSON.parse(raw));
  } catch {
    return null;
  }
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
