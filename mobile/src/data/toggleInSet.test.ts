import { toggleInSet } from './toggleInSet';

describe('toggleInSet', () => {
  it('adds a missing value and removes a present one without changing the original', () => {
    const start = new Set(['a']);
    expect([...toggleInSet(start, 'b')].sort()).toEqual(['a', 'b']);
    expect([...toggleInSet(start, 'a')]).toEqual([]);
    expect([...start]).toEqual(['a']);
  });
});
