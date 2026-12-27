import { equipmentDescription } from './equipmentDescriptions';
import { loadExercises } from './exercises';

describe('equipmentDescription', () => {
  it('describes every kind of equipment in the exercise database', () => {
    const equipment = new Set(loadExercises().flatMap((exercise) => exercise.equipment));

    expect(equipment.size).toBeGreaterThan(0);
    for (const id of equipment) {
      const description = equipmentDescription(id);
      expect({ id, description }).toEqual({ id, description: expect.stringMatching(/\S/) });
    }
  });

  it('returns a description for a known id', () => {
    expect(equipmentDescription('smith_machine')).toMatch(/rails/);
  });

  it('returns undefined for an id it does not know, including names inherited from objects', () => {
    expect(equipmentDescription('hovercraft')).toBeUndefined();
    expect(equipmentDescription('toString')).toBeUndefined();
    expect(equipmentDescription('constructor')).toBeUndefined();
  });
});
