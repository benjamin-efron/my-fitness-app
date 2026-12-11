import { ALWAYS_AVAILABLE_EQUIPMENT, availableEquipment, needsNoGear } from './gym';

describe('needsNoGear', () => {
  it('is true only for the equipment values that need nothing: none and bodyweight', () => {
    expect(needsNoGear('none')).toBe(true);
    expect(needsNoGear('bodyweight')).toBe(true);
    expect(needsNoGear('dumbbell')).toBe(false);
    expect(needsNoGear('smith_machine')).toBe(false);
  });

  it('lists exactly those two as always available', () => {
    expect([...ALWAYS_AVAILABLE_EQUIPMENT].sort()).toEqual(['bodyweight', 'none']);
  });
});

describe('availableEquipment', () => {
  it("is the gym's own equipment plus what needs no gear", () => {
    const available = availableEquipment({ equipment: ['dumbbell', 'cable'], updatedAt: '2026-12-11T00:00:00.000Z' });

    expect([...available].sort()).toEqual(['bodyweight', 'cable', 'dumbbell', 'none']);
  });

  it('is only what needs no gear for a gym saved with nothing ticked', () => {
    const available = availableEquipment({ equipment: [], updatedAt: '2026-12-11T00:00:00.000Z' });

    expect([...available].sort()).toEqual(['bodyweight', 'none']);
  });
});
