import { Platform } from 'react-native';

import { seedSavedData } from './seed';
import type { SeedData } from './seed';

/** Where screenshots and prototypes leave sample data for the web build to start with. */
const SEED_KEY = 'seed';

/**
 * On web, saves the sample data that screenshots and prototypes left in the
 * browser's `localStorage` under `seed`, replacing everything saved, and
 * removes it so a reload doesn't load it again. A failure is logged as an
 * error, so a screenshot fails. Does nothing on iOS.
 *
 * `seedSavedData` joins the database's queue straight away, so calling this
 * before any screen reads means every screen sees the sample data.
 */
export function applyWebSeed(): void {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') {
    return;
  }
  const raw = localStorage.getItem(SEED_KEY);
  if (raw === null) {
    return;
  }
  localStorage.removeItem(SEED_KEY);
  let data: SeedData;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    console.error("The sample data left under 'seed' isn't JSON, so it wasn't loaded.", error);
    return;
  }
  seedSavedData(data).catch((error) => console.error("Couldn't load the sample data left under 'seed'.", error));
}
