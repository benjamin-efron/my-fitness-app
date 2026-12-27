/**
 * The current time, read through one function so a test can fix it with
 * `jest.mock('@/data/clock', ...)`, which stays inside that test file.
 */
export function currentTime(): Date {
  return new Date();
}
