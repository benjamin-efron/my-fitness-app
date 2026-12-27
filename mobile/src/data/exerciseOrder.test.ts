import { sortByMuscleCountDesc } from './exerciseOrder';

function exercise(id: string, primaryMuscles: string[], secondaryMuscles: string[]) {
  return { id, name: id, primaryMuscles, secondaryMuscles, equipment: [] };
}

describe('sortByMuscleCountDesc', () => {
  it('orders by total muscles worked, most first, keeping ties in their original order', () => {
    const curl = exercise('curl', ['biceps'], []);
    const hipThrust = exercise('hip-thrust', ['glutes'], ['hamstrings']);
    const legCurl = exercise('leg-curl', ['hamstrings'], ['glutes']);
    const squat = exercise('squat', ['quads', 'glutes'], ['hamstrings', 'core']);

    expect(sortByMuscleCountDesc([curl, hipThrust, legCurl, squat])).toEqual([squat, hipThrust, legCurl, curl]);
  });
});
