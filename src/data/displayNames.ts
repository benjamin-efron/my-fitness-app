/**
 * Readable names for the raw ids stored in `data/exercises.json`, such
 * as `upper_back` or `smith_machine`. The ids stay the stored and
 * filtered values everywhere; this is only for what the user reads.
 *
 * Names that a plain "underscores to spaces, capital first letter"
 * rule would get wrong are listed by hand. Anything else falls back to
 * that rule, so a new id in the data still reads sensibly without a
 * change here.
 */
const SPECIAL_NAMES: Record<string, string> = {
  ez_bar: 'EZ bar',
  none: 'No equipment',
};

export function displayName(id: string): string {
  const special = SPECIAL_NAMES[id];
  if (special) {
    return special;
  }
  const spaced = id.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** A list of ids as one comma-separated line of readable names. */
export function displayNames(ids: string[]): string {
  return ids.map(displayName).join(', ');
}
