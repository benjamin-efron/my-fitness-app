import { applyFilters, NO_FILTERS, searchByName } from './filters';
import type { Exercise } from '@/data/exercises';

function exercise(name: string, primaryMuscles: string[], secondaryMuscles: string[], equipment: string): Exercise {
  return { id: name, name, primaryMuscles, secondaryMuscles, equipment: [equipment] };
}

const fatGripCurl = exercise('Fat Grip Curl', ['biceps'], ['forearms'], 'dumbbell');
const bandCurl = exercise('Band Curl', ['biceps'], [], 'band');
const wristRoll = exercise('Wrist Roll', ['forearms'], [], 'barbell');
const all = [fatGripCurl, bandCurl, wristRoll];

describe('searchByName', () => {
  it('finds any part of a name, ignoring capital letters and spaces around it', () => {
    expect(searchByName(all, ' cURl ')).toEqual([fatGripCurl, bandCurl]);
  });
});

describe('applyFilters', () => {
  it('keeps everything, in order, with nothing chosen', () => {
    expect(applyFilters(all, NO_FILTERS)).toEqual(all);
  });

  it('keeps only exercises that work every chosen muscle group, directly or indirectly', () => {
    expect(applyFilters(all, { ...NO_FILTERS, muscleGroups: new Set(['biceps', 'forearms']) })).toEqual([fatGripCurl]);
  });

  it('keeps exercises that use any of the chosen equipment', () => {
    expect(applyFilters(all, { ...NO_FILTERS, equipment: new Set(['band', 'barbell']) })).toEqual([bandCurl, wristRoll]);
  });

  it('applies muscle groups and equipment together', () => {
    const filters = { muscleGroups: new Set(['biceps']), equipment: new Set(['band', 'barbell']) };

    expect(applyFilters(all, filters)).toEqual([bandCurl]);
  });
});
