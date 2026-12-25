/** @jest-environment node */
const { lint } = require('../testing');

const REPORTED = [expect.stringMatching(/^app\/modules-through-index: Import from '@\/muscleGroupTiers'/)];

test.each([
  ['src/app/program/index.tsx', "import { TierBar } from '@/muscleGroupTiers/TierBar';"],
  ['src/components/ProgramGroups.tsx', "import { TierBar } from '../muscleGroupTiers/TierBar';"],
  ['src/exerciseFilters/filters.ts', "import type { Tier } from '@/muscleGroupTiers/tiers';"],
  ['src/components/ProgramGroups.test.tsx', "import { TierBar } from '@/muscleGroupTiers/TierBar';"],
])('%s cannot reach inside a module: %s', (file, code) => {
  expect(lint(file, code)).toEqual(REPORTED);
});

test.each([
  ['src/app/program/index.tsx', "import { TierBar } from '@/muscleGroupTiers';"],
  ['src/muscleGroupTiers/coverage.ts', "import { MUSCLE_GROUPS } from './tiers';"],
  // Neither of these folders is a module.
  ['src/app/program/index.tsx', "import { getProgram } from '@/data/programStorage';"],
  ['src/components/Example.test.tsx', "import Home from '@/app/index';"],
  ['src/app/program/index.tsx', "import { View } from 'react-native';"],
])('%s can do this: %s', (file, code) => {
  expect(lint(file, code)).toEqual([]);
});
