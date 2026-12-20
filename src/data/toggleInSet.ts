/** Returns a copy of `set` with `value` added if it was missing, or removed if it was there. */
export function toggleInSet(set: ReadonlySet<string>, value: string): ReadonlySet<string> {
  const next = new Set(set);
  if (next.has(value)) {
    next.delete(value);
  } else {
    next.add(value);
  }
  return next;
}
