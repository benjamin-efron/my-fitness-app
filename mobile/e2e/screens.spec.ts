import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import type { SavedData } from '@/testing/savedData';

import {
  coverageSampleData,
  debugSampleData,
  gymSampleData,
  historyNow,
  historySampleData,
  sampleData,
  splitSampleData,
  workoutSampleData,
} from './sample-data';

/**
 * Takes a picture of each screen below. Add an entry for any new screen or
 * state worth seeing, and keep existing names the same: pull requests compare
 * pictures by name against main.
 */

type Screen = {
  name: string;
  path: string;
  /** Saved data to start with. Defaults to none, as if the app was just installed. */
  data?: SavedData;
  /** The time the browser's clock reads, as ISO 8601, for screens that show dates. Defaults to the real time. */
  now?: string;
  /** Errors this screen makes the browser log, such as for a refused request. Any other fails its picture. */
  expectedErrors?: RegExp[];
  /** Gets to the right place, and checks it arrived. */
  steps: (page: Page) => Promise<void>;
};

/** Waits until the workout page takes taps again: it ignores any right after the buttons move, as in a double tap. */
const settle = (page: Page) => page.waitForTimeout(700);

/** One of Cognito's or the backend's answers. `null` is a server that isn't running. */
type Answer = { status?: number; json: object } | null;

/** A token the app can read. It's made up as the pictures are taken, and nothing checks who signed it. */
function token(use: string) {
  const now = Math.floor(Date.now() / 1000);
  const parts = [{ alg: 'none' }, { token_use: use, sub: 'made-up', 'cognito:username': 'made-up', iat: now, exp: now + 3600 }];
  return [...parts.map((part) => Buffer.from(JSON.stringify(part)).toString('base64url')), 'made-up'].join('.');
}

const tokens = (): Answer => ({
  json: { AuthenticationResult: { AccessToken: token('access'), IdToken: token('id'), RefreshToken: 'made-up' } },
});
const askForNewPassword: Answer = {
  json: {
    ChallengeName: 'NEW_PASSWORD_REQUIRED',
    Session: 'made-up',
    ChallengeParameters: { USER_ID_FOR_SRP: 'made-up', requiredAttributes: '[]', userAttributes: '{}' },
  },
};
const madeUpId = '11111111-2222-3333-4444-555555555555';

/** Answers for Cognito and the backend, whose addresses are in `scripts/screenshots.py`. */
async function answerSignIn(page: Page, { cognito, backend }: { cognito: Answer; backend?: Answer }) {
  const answers: [string, Answer][] = [
    ['http://127.0.0.1:3002/**', cognito],
    ['http://127.0.0.1:3000/**', backend ?? null],
  ];
  for (const [address, answer] of answers) {
    // Playwright answers a browser's preflight requests by itself.
    await page.route(address, (route) =>
      answer
        ? route.fulfill({ ...answer, headers: { 'Access-Control-Allow-Origin': '*' } })
        : route.abort('connectionrefused')
    );
  }
}

async function signIn(page: Page) {
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByLabel('Password').fill('made-up');
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const screens: Screen[] = [
  {
    name: 'home',
    path: '/',
    steps: async (page) => {
      await expect(page.getByText('Start workout')).toBeVisible();
      await expect(page.getByText('Program', { exact: true })).toBeVisible();
      await expect(page.getByText('My Gym', { exact: true })).toBeVisible();
      await expect(page.getByText('Account', { exact: true })).toBeVisible();
      await expect(page.getByText('Debug tools', { exact: true })).toBeVisible();
    },
  },
  {
    name: 'calibrate-first-time',
    path: '/calibrate',
    steps: (page) => expect(page.getByText('Not covered yet (12)')).toBeVisible(),
  },
  {
    name: 'calibrate-groups',
    path: '/calibrate',
    data: coverageSampleData,
    steps: async (page) => {
      await expect(page.getByText('Not covered yet (2)')).toBeVisible();
      await expect(page.getByTestId('calibration-group-hamstrings')).toContainText('1 direct · 1 indirect');
    },
  },
  {
    name: 'calibrate-search',
    path: '/calibrate',
    data: gymSampleData,
    steps: async (page) => {
      await page.getByPlaceholder('Search all exercises').fill('Barbell Bench Press');
      await expect(page.getByText("Needs equipment your gym doesn't have")).toBeVisible();
      await expect(page.getByText('12 reps at 135 lbs 👍')).toBeVisible();
    },
  },
  {
    name: 'calibrate-group',
    path: '/calibrate',
    data: { ...coverageSampleData, gym: gymSampleData.gym },
    steps: async (page) => {
      await page.getByTestId('calibration-group-quads').click();
      await expect(page.getByRole('button', { name: 'Remove Dumbbell' })).toBeVisible();
      await expect(page.getByTestId(/^exercise-card-/).first()).toBeVisible();
    },
  },
  {
    name: 'calibrate-group-calibrated',
    path: '/calibrate',
    data: coverageSampleData,
    steps: async (page) => {
      await page.getByTestId('calibration-group-shoulders').click();
      await page.getByRole('button', { name: 'Calibrated (2)' }).click();
      await expect(page.getByText('12 reps at 135 lbs 👍')).toBeVisible();
      await expect(page.getByText('8 reps 👍', { exact: true })).toBeVisible();
    },
  },
  {
    name: 'calibrate-group-search',
    path: '/calibrate',
    data: { ...coverageSampleData, gym: gymSampleData.gym },
    steps: async (page) => {
      await page.getByTestId('calibration-group-chest').click();
      await page.getByPlaceholder('Search chest exercises').fill('Barbell Bench Press');
      await expect(page.getByText('Calibrated (1)')).toBeVisible();
    },
  },
  {
    name: 'calibrate-filters',
    path: '/calibrate',
    data: gymSampleData,
    steps: async (page) => {
      await page.getByTestId('calibration-group-biceps').click();
      await page.getByRole('button', { name: 'Filters', exact: true }).click();
      await page.getByRole('button', { name: /^Also works Forearms/ }).click();
      await expect(page.getByRole('button', { name: /^Show \d+ exercises?$/ })).toBeVisible();
    },
  },
  {
    name: 'calibrate-form',
    path: '/calibrate',
    data: sampleData,
    steps: async (page) => {
      await page.getByPlaceholder('Search all exercises').fill('Barbell Bench Press');
      await page.getByTestId('exercise-card-bench_press').click();
      await expect(page.getByLabel('Reps completed')).toHaveValue('12');
    },
  },
  {
    name: 'calibrate-form-no-weight',
    path: '/calibrate',
    data: coverageSampleData,
    steps: async (page) => {
      await page.getByPlaceholder('Search all exercises').fill('Pull-Up');
      await page.getByTestId('exercise-card-pull_up').click();
      await expect(page.getByText('Weight used (lbs, optional)')).toBeVisible();
      await expect(page.getByLabel('Reps completed')).toHaveValue('8');
    },
  },
  {
    name: 'program-empty',
    path: '/program',
    steps: (page) => expect(page.getByText('No exercises yet.')).toBeVisible(),
  },
  {
    name: 'program-groups',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await expect(page.getByTestId('group-row-calves')).toContainText('No sets yet');
    },
  },
  {
    name: 'program-group',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByTestId('group-row-chest').click();
      await expect(page.getByRole('button', { name: /^Barbell Bench Press/ })).toBeVisible();
    },
  },
  {
    name: 'program-group-empty',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByTestId('group-row-calves').click();
      await expect(page.getByText('Nothing in your program works this yet.')).toBeVisible();
    },
  },
  {
    name: 'program-exercises',
    path: '/program',
    data: splitSampleData,
    steps: async (page) => {
      await expect(page.getByText('2 of 3 weekly sets placed · 1 left to place')).toBeVisible();
    },
  },
  {
    name: 'program-target',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: /^Barbell Bench Press/ }).click();
      await page.getByRole('button', { name: 'One more set a week' }).click();
      await page.getByRole('button', { name: 'One more set a week' }).click();
      await expect(page.getByTestId('weekly-sets')).toHaveText('8');
    },
  },
  {
    name: 'program-target-small-share',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: /^Barbell Back Squat/ }).click();
      await page.getByRole('button', { name: 'One more set a week' }).click();
      await expect(page.getByTestId('weekly-sets')).toHaveText('6');
      // A quarter of the last step, all of it from Barbell Back Squat.
      await expect(page.getByTestId('effect-added-5-glutes')).toBeVisible();
      await expect(page.getByTestId('effect-solid-5-glutes')).toHaveCount(0);
    },
  },
  {
    name: 'program-target-preview',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByTestId('group-row-calves').click();
      await page.getByRole('button', { name: 'Add an exercise' }).click();
      await page.getByRole('switch', { name: 'Calibrated only' }).click();
      await page.getByTestId(/^exercise-card-/).first().click();
      await page.getByRole('button', { name: 'One more set a week' }).click();
      await expect(page.getByTestId('effect-row-calves')).toContainText('No tier yet → Maintain');
    },
  },
  {
    name: 'program-tiers',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByRole('button', { name: 'About tiers' }).click();
      await expect(page.getByText('What tiers mean')).toBeVisible();
      // The sheet slides up, so wait for it to settle.
      await page.waitForTimeout(500);
    },
  },
  {
    name: 'program-undo',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: /^Pull-Up/ }).click();
      await page.getByRole('button', { name: 'Remove from program' }).click();
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    },
  },
  {
    name: 'program-warmups',
    path: '/program/warmups',
    data: sampleData,
    steps: (page) => expect(page.getByText('Shoulder Pass-Throughs')).toBeVisible(),
  },
  {
    name: 'program-picker',
    path: '/program/pick',
    data: coverageSampleData,
    steps: (page) => expect(page.getByTestId(/^exercise-card-/).first()).toBeVisible(),
  },
  {
    name: 'program-picker-group',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByTestId('group-row-calves').click();
      await page.getByRole('button', { name: 'Add an exercise' }).click();
      await expect(page.getByRole('button', { name: 'Muscles', exact: true })).toContainText('Calves');
      // Nothing that works calves is calibrated.
      await expect(page.getByText(/^No calibrated exercise matches/)).toBeVisible();
    },
  },
  {
    name: 'program-picker-search',
    path: '/program/pick',
    data: coverageSampleData,
    steps: async (page) => {
      await page.getByPlaceholder('Search exercises').fill('Barbell Back Squat');
      await expect(page.getByText('In program').first()).toBeVisible();
    },
  },
  {
    name: 'program-picker-equipment-filter',
    path: '/program/pick',
    data: coverageSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Equipment', exact: true }).click();
      await page.getByRole('button', { name: 'Filter by equipment: Barbell' }).click();
      await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
      await expect(page.getByText('Barbell Back Squat', { exact: true })).toBeVisible();
    },
  },
  {
    name: 'program-days-new',
    path: '/workout',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Plan days' }).click();
      await expect(page.getByRole('button', { name: 'Day 3', exact: true })).toBeVisible();
    },
  },
  {
    name: 'program-days-placing',
    path: '/program',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Days', exact: true }).click();
      await page.getByRole('button', { name: 'Day 2', exact: true }).click();
      await page.getByRole('button', { name: 'One more set of Romanian Deadlift on Day 2' }).click();
      await page.getByRole('button', { name: 'One more set of Romanian Deadlift on Day 2' }).click();
      await expect(page.getByRole('button', { name: "Make Romanian Deadlift's weekly target 4" })).toBeVisible();
    },
  },
  {
    name: 'workout-no-program',
    path: '/workout',
    steps: (page) => expect(page.getByRole('button', { name: 'Program', exact: true })).toBeVisible(),
  },
  {
    name: 'workout-not-split',
    path: '/workout',
    data: sampleData,
    steps: (page) => expect(page.getByRole('button', { name: 'Plan days' })).toBeVisible(),
  },
  {
    name: 'workout-pick-day',
    path: '/workout',
    data: splitSampleData,
    steps: (page) => expect(page.getByRole('button', { name: 'Start Day 3' })).toBeVisible(),
  },
  {
    name: 'workout-logging',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      for (const set of [1, 2, 3]) {
        await page.getByRole('button', { name: `Complete set ${set} of Barbell Bench Press` }).click();
        await settle(page);
      }
      await expect(page.getByRole('button', { name: 'Complete set 1 of Barbell Back Squat' })).toBeVisible();
    },
  },
  {
    name: 'workout-set-cards',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      await page.getByRole('button', { name: 'Complete set 1 of Barbell Bench Press' }).click();
      await expect(page.getByRole('button', { name: 'Change set 1 of Barbell Bench Press, 9 × 135 lbs' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Complete set 2 of Barbell Bench Press' })).toBeVisible();
    },
  },
  {
    name: 'workout-change-set',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Change set 1 of Barbell Back Squat' }).click();
      await settle(page);
      await page.getByRole('button', { name: '9 reps for Barbell Back Squat set 1' }).click();
      await expect(page.getByRole('button', { name: 'Mark set 1 of Barbell Back Squat not done' })).toBeVisible();
    },
  },
  {
    name: 'workout-type-weight',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      await page.getByRole('button', { name: 'Type weight for Barbell Bench Press set 1' }).click();
      await expect(page.getByLabel('Weight for Barbell Bench Press set 1', { exact: true })).toHaveValue('135');
    },
  },
  {
    name: 'workout-typed-not-valid',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      await page.getByRole('button', { name: 'Type weight for Barbell Bench Press set 1' }).click();
      await page.getByLabel('Weight for Barbell Bench Press set 1', { exact: true }).fill('heavy');
      await page.getByRole('button', { name: 'Complete set 1 of Barbell Bench Press' }).click();
      await expect(page.getByText('Type a weight of 0 or more, or leave it empty for no weight.')).toBeVisible();
    },
  },
  {
    name: 'workout-finish-stopped',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      await page.getByRole('button', { name: 'Complete set 1 of Barbell Bench Press' }).click();
      await settle(page);
      // Enough sets that Finish is well below the field.
      for (let added = 0; added < 8; added += 1) {
        await page.getByRole('button', { name: 'Add a set of Barbell Bench Press' }).click();
        await settle(page);
      }
      await page.getByRole('button', { name: 'Type weight for Barbell Bench Press set 2' }).click();
      await page.getByLabel('Weight for Barbell Bench Press set 2', { exact: true }).fill('heavy');
      const finish = page.getByRole('button', { name: 'Finish workout' });
      await finish.scrollIntoViewIfNeeded();
      const message = page.getByText('Type a weight of 0 or more, or leave it empty for no weight.');
      await expect(page.getByText('Set 2 of', { exact: false })).not.toBeInViewport();
      await finish.click();
      await expect(message).toBeInViewport();
      await expect(page.getByText('Set 2 of', { exact: false })).toBeInViewport();
      await settle(page);
    },
  },
  {
    name: 'workout-resumed',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await expect(page.getByTestId('workout-progress')).toHaveText('4 of 6 sets · 1 of 2 exercises done');
      await expect(page.getByRole('button', { name: 'Complete set 2 of Barbell Back Squat' })).toBeVisible();
    },
  },
  {
    name: 'workout-all-done',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Complete set 2 of Barbell Back Squat' }).click();
      await settle(page);
      await page.getByRole('button', { name: 'Complete set 3 of Barbell Back Squat' }).click();
      await expect(page.getByText("That's every exercise done.")).toBeVisible();
    },
  },
  {
    name: 'workout-discard-question',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Discard workout' }).click();
      await expect(page.getByRole('button', { name: 'Discard', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Discard', exact: true }).scrollIntoViewIfNeeded();
    },
  },
  {
    name: 'workout-saved',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Finish workout' }).click();
      await expect(page.getByText('Workout saved')).toBeVisible();
    },
  },
  {
    name: 'history-empty',
    path: '/history',
    steps: async (page) => {
      await expect(page.getByText('No workouts yet. Finished workouts show up here.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
    },
  },
  {
    name: 'history',
    path: '/history',
    data: historySampleData,
    now: historyNow,
    steps: async (page) => {
      await expect(page.getByText('2 workouts this week')).toBeVisible();
      await expect(page.getByText('December 2026')).toBeVisible();
      await expect(page.getByText('Wednesday, Dec 9', { exact: true })).toBeVisible();
    },
  },
  {
    name: 'history-earlier-month',
    path: '/history',
    data: historySampleData,
    now: historyNow,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Previous month' }).click();
      await page.getByRole('button', { name: 'Tuesday, Nov 17: worked out' }).click();
      await expect(page.getByText('November 2026')).toBeVisible();
      await expect(page.getByText('Skipped')).toBeVisible();
    },
  },
  {
    name: 'gym-new',
    path: '/gym',
    steps: async (page) => {
      await expect(page.getByText('Not set up yet, so exercise lists show every exercise.')).toBeVisible();
      await expect(page.getByText('Always included: Bodyweight, No equipment')).toBeVisible();
      await expect(page.getByRole('checkbox', { name: 'Machine', exact: true })).not.toBeChecked();
    },
  },
  {
    name: 'gym-ticking',
    path: '/gym',
    steps: async (page) => {
      await page.getByRole('checkbox', { name: 'Dumbbell', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Kettlebell', exact: true }).click();
      await expect(page.getByRole('checkbox', { name: 'Kettlebell', exact: true })).toBeChecked();
      await expect(page.getByRole('button', { name: 'Clear all', exact: true })).toBeVisible();
    },
  },
  {
    name: 'gym-description',
    path: '/gym',
    steps: async (page) => {
      await page.getByRole('button', { name: 'About Smith machine', exact: true }).click();
      await expect(page.getByText(/only moves straight up and down/)).toBeVisible();
      await expect(page.getByRole('checkbox', { name: 'Smith machine', exact: true })).not.toBeChecked();
    },
  },
  {
    name: 'gym-saved',
    path: '/gym',
    data: gymSampleData,
    steps: async (page) => {
      await expect(page.getByRole('checkbox', { name: 'Dumbbell', exact: true })).toBeChecked();
      await expect(page.getByRole('checkbox', { name: 'Machine', exact: true })).toBeChecked();
      await expect(page.getByRole('checkbox', { name: 'Smith machine', exact: true })).not.toBeChecked();
      await expect(page.getByText('Not set up yet, so exercise lists show every exercise.')).toBeHidden();
    },
  },
  {
    name: 'program-picker-my-gym',
    path: '/program/pick',
    data: { ...gymSampleData, calibrations: coverageSampleData.calibrations },
    steps: async (page) => {
      await expect(page.getByText('My gym only', { exact: true })).toBeVisible();
      await expect(page.getByTestId(/^exercise-card-/).first()).toBeVisible();
    },
  },
  {
    name: 'account-signed-out',
    path: '/',
    steps: async (page) => {
      await page.getByText('Account', { exact: true }).click();
      await expect(page.getByLabel('Email')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    },
  },
  {
    name: 'account-wrong-password',
    path: '/account',
    expectedErrors: [/status of 400/],
    steps: async (page) => {
      const refusal = { __type: 'NotAuthorizedException', message: 'Incorrect username or password.' };
      await answerSignIn(page, { cognito: { status: 400, json: refusal } });
      await signIn(page);
      await expect(page.getByText('The email or password is wrong.')).toBeVisible();
      await expect(page.getByLabel('Email')).toHaveValue('sam@example.com');
    },
  },
  {
    name: 'account-new-password',
    path: '/account',
    steps: async (page) => {
      await answerSignIn(page, { cognito: askForNewPassword });
      await signIn(page);
      await page.getByLabel('New password', { exact: true }).fill('one');
      await page.getByLabel('New password again').fill('another');
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText("These passwords aren't the same.")).toBeVisible();
    },
  },
  {
    name: 'account-new-password-in-doubt',
    path: '/account',
    expectedErrors: [/ERR_CONNECTION_REFUSED/],
    steps: async (page) => {
      await answerSignIn(page, { cognito: askForNewPassword });
      await signIn(page);
      await page.getByLabel('New password', { exact: true }).fill('made-up');
      await page.getByLabel('New password again').fill('made-up');
      await answerSignIn(page, { cognito: null });
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText(/There's no connection/)).toBeVisible();
      await expect(page.getByText(/Sign in with the new password first/)).toBeVisible();
      await expect(page.getByLabel('Email')).toHaveValue('sam@example.com');
    },
  },
  {
    name: 'account-signed-in',
    path: '/account',
    steps: async (page) => {
      await answerSignIn(page, { cognito: tokens(), backend: { json: { id: madeUpId } } });
      await signIn(page);
      await expect(page.getByText(madeUpId)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
    },
  },
  {
    name: 'account-backend-down',
    path: '/account',
    expectedErrors: [/ERR_CONNECTION_REFUSED/],
    steps: async (page) => {
      await answerSignIn(page, { cognito: tokens(), backend: null });
      await signIn(page);
      await expect(page.getByText(/The backend isn't running/)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    },
  },
  {
    name: 'debug',
    path: '/',
    data: debugSampleData,
    now: historyNow,
    steps: async (page) => {
      await page.getByText('Debug tools', { exact: true }).click();
      await expect(page.getByText('4 exercises calibrated')).toBeVisible();
      await expect(page.getByText('9 finished workouts')).toBeVisible();
      await expect(page.getByText('Day 1, not finished')).toBeVisible();
    },
  },
  {
    name: 'debug-asking',
    path: '/debug',
    data: debugSampleData,
    now: historyNow,
    steps: async (page) => {
      await expect(page.getByText('4 exercises calibrated')).toBeVisible();
      await page.getByRole('button', { name: 'Clear Calibration' }).click();
      await expect(page.getByText("Clear every calibration? This can't be undone.")).toBeVisible();
      await expect(page.getByRole('button', { name: 'Yes, clear' })).toBeVisible();
    },
  },
  {
    name: 'debug-cleared',
    path: '/debug',
    data: debugSampleData,
    now: historyNow,
    steps: async (page) => {
      await expect(page.getByText('4 exercises calibrated')).toBeVisible();
      await page.getByRole('button', { name: 'Clear Calibration' }).click();
      await page.getByRole('button', { name: 'Yes, clear' }).click();
      await expect(page.getByText('Cleared every calibration.')).toBeVisible();
      await expect(page.getByTestId('debug-row-Calibration')).toContainText('Nothing saved');
      await expect(page.getByTestId('debug-row-Program')).toContainText('4 exercises on 3 days');
    },
  },
];

const folder = process.env.SCREENSHOT_DIR ?? 'screenshots';

function firstLines(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  // eslint-disable-next-line no-control-regex
  const lines = message.replace(/\u001b\[[0-9;]*m/g, '').split('\n');
  return lines.filter((line) => line.trim()).slice(0, 8).join('\n');
}

for (const screen of screens) {
  test(screen.name, async ({ page }) => {
    const save = (file: string, contents: string) => writeFileSync(path.join(folder, file), contents);
    const photograph = (file: string) => page.screenshot({ path: path.join(folder, file), animations: 'disabled' });
    mkdirSync(folder, { recursive: true });

    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

    // The app fills its database from this when the page loads.
    await page.addInitScript((data) => localStorage.setItem('sampleData', JSON.stringify(data)), screen.data ?? {});

    if (screen.now) {
      await page.clock.setFixedTime(screen.now);
    }

    try {
      await page.goto(screen.path);
      // A browser scrolls anything too tall. An iPhone only scrolls what the app says to, so do the same here.
      await page.addStyleTag({ content: 'html, body { overflow: clip; }' });
      await screen.steps(page);
      const unexpected = errors.filter((error) => !screen.expectedErrors?.some((expected) => expected.test(error)));
      expect(unexpected, 'errors in the browser console').toEqual([]);
      await photograph(`${screen.name}.png`);
    } catch (error) {
      save(`${screen.name}.failed.txt`, firstLines(error));
      await photograph(`${screen.name}.failed.png`).catch(() => {});
      throw error;
    }
  });
}
