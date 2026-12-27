import { displayName, displayNames } from './displayNames';

describe('displayName', () => {
  it('turns an id with an underscore into words with a capital first letter', () => {
    expect(displayName('upper_back')).toBe('Upper back');
    expect(displayName('smith_machine')).toBe('Smith machine');
  });

  it('capitalizes a single-word id', () => {
    expect(displayName('chest')).toBe('Chest');
    expect(displayName('barbell')).toBe('Barbell');
  });

  it('uses the hand-written names where the plain rule would read wrong', () => {
    expect(displayName('ez_bar')).toBe('EZ bar');
    expect(displayName('none')).toBe('No equipment');
  });
});

describe('displayNames', () => {
  it('joins readable names with commas', () => {
    expect(displayNames(['upper_back', 'lats'])).toBe('Upper back, Lats');
  });

  it('returns an empty string for an empty list', () => {
    expect(displayNames([])).toBe('');
  });
});
