export const meta = {
  name: 'build',
  description: 'Plan a roadmap item, review its spec until it passes, add the tests it missed, build it, then write the tests the build missed. Leaves the work uncommitted.',
  whenToUse: 'To build something without the user. Pass the name of a roadmap item, or describe the change. Start on a fresh branch.',
  phases: [
    { title: 'Plan', detail: 'One agent explores the app and writes an OpenSpec change' },
    { title: 'Review', detail: 'review-spec checks the spec and another agent fixes it, for up to three reviews' },
    { title: 'Tests', detail: 'plan-tests adds the test cases the plan missed, if any' },
    { title: 'Build', detail: 'One agent builds the change, updates the maps and runs make check' },
    { title: 'Test', detail: 'write-tests adds the tests the build missed, and fixes the app once if they find bugs' },
  ],
}

const MAX_REVIEWS = 3

const strings = description => ({ type: 'array', items: { type: 'string' }, description })

const NEEDS_USER = {
  type: 'string',
  description: 'What you need from the user, and why you had to stop. Empty if you did not have to stop.',
}

const NOTES = strings(
  'What the next agents should know and the files of the change do not say: surprises, and anything you are unsure about. Empty if there is nothing.'
)

const BUGS = strings('Bugs you noticed in the app that are not part of this change. Say which you confirmed. Empty if none.')

const PLAN = {
  type: 'object',
  properties: {
    change: { type: 'string', description: 'The name of the OpenSpec change, which is its folder in openspec/changes/. Empty if you did not write one.' },
    summary: { type: 'string', description: 'What will be different for the user, in a sentence or two' },
    leftOut: strings('Parts of the request this change does not cover, and why. Empty if it covers everything.'),
    notes: NOTES,
    bugs: BUGS,
    needsUser: NEEDS_USER,
  },
  required: ['change', 'summary', 'leftOut', 'notes', 'bugs', 'needsUser'],
}

const FIX = {
  type: 'object',
  properties: {
    notFixed: strings('Each blocking problem you did not fix, and why. Empty if you fixed them all.'),
    notes: NOTES,
  },
  required: ['notFixed', 'notes'],
}

const BUILD = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'What now works, and how to try it' },
    checkPassed: { type: 'boolean', description: 'Whether make check passed on the final code. False if you did not run it.' },
    unfinished: strings('Anything in the spec or tasks that is not done, and why. Empty if everything is done.'),
    maps: { type: 'string', description: 'What you changed in the maps, or that you compared them and they still match' },
    guesses: strings('Anything you had to guess because the plan did not say. Empty if none.'),
    bugs: BUGS,
    needsUser: NEEDS_USER,
  },
  required: ['summary', 'checkPassed', 'unfinished', 'maps', 'guesses', 'bugs', 'needsUser'],
}

const list = items => items.map(item => `- ${typeof item === 'string' ? item : JSON.stringify(item)}`).join('\n') || '- None'

if (!args) return { result: 'NOT STARTED', reason: 'Pass the name of a roadmap item, or describe the change.' }
const task = typeof args === 'string' ? args : JSON.stringify(args)

// Plan

phase('Plan')
const plan = await agent(`Plan this change to the app. If it names a roadmap item, the item in openspec/roadmap.md is the full request.\n\n${task}`, {
  agentType: 'spec-writer',
  label: 'plan',
  schema: PLAN,
})
if (!plan) return { result: 'NOT PLANNED', reason: 'The planning agent failed or was stopped.' }
if (plan.needsUser) return { result: 'NEEDS USER', reason: plan.needsUser, plan }
if (!plan.change) return { result: 'NOT PLANNED', reason: 'The planning agent did not write a change.', plan }

// Review. Only a review that passed, or found that no spec has to change, gets past this loop.

const { change } = plan
const notes = [...plan.notes]
const reviews = []

while (true) {
  phase('Review')
  const review = await workflow('review-spec', change)
  reviews.push(review)
  log(`Review ${reviews.length} of ${MAX_REVIEWS}: ${review.result}, ${review.blocking.length} blocking`)

  if (review.result === 'PASSED') break
  if (review.result === 'NO SPECS') {
    notes.push('This change has no spec files on purpose: its .openspec.yaml sets skip_specs, because no spec has to change.')
    break
  }
  if (review.result !== 'BLOCKED') return { result: 'SPEC NOT REVIEWED', reason: 'The review did not cover every spec file.', plan, notes, reviews }
  if (reviews.length === MAX_REVIEWS) return { result: 'SPEC BLOCKED', reason: `Blocking problems remain after ${MAX_REVIEWS} reviews.`, plan, notes, reviews }

  const fix = await agent(
    `Fix the spec of the OpenSpec change ${change}.

Blocking problems:
${list(review.blocking)}

Suggestions:
${list(review.suggestions)}

Notes from the agents before you:
${list(notes)}`,
    { agentType: 'spec-fixer', label: `fix ${reviews.length}`, phase: 'Review', schema: FIX }
  )
  if (!fix) return { result: 'SPEC BLOCKED', reason: 'The fixing agent failed or was stopped.', plan, notes, reviews }
  notes.push(...fix.notes, ...fix.notFixed.map(problem => `Left as it was after review ${reviews.length}: ${problem}`))
}

// Tests. Extra test cases are a bonus, so the build goes on without them.

phase('Tests')
const tests = await workflow('plan-tests', change)
log(`Tests: ${tests.result}, ${tests.added.length} added`)
notes.push(...tests.notes)
if (tests.result === 'NOT DONE') notes.push(`Adding test cases to tasks.md did not finish: ${tests.reason} Check that tasks.md is valid.`)

// Build

phase('Build')
const build = await agent(
  `Build the OpenSpec change ${change}. ${reviews.at(-1).result === 'NO SPECS' ? 'It has no spec to review.' : 'Its spec has passed review.'}

Notes from the agents before you:
${list(notes)}`,
  { agentType: 'builder', label: 'build', schema: BUILD }
)

if (build?.needsUser) return { result: 'NEEDS USER', reason: build.needsUser, change, plan, notes, reviews, tests, build }
if (!build || !build.checkPassed || build.unfinished.length) {
  return { result: 'UNFINISHED', reason: 'The build is not finished, so its tests were not reviewed.', change, plan, notes, reviews, tests, build }
}

// Test. Only finished work gets a second look at its tests.

phase('Test')
notes.push(...build.guesses.map(guess => `Guessed while building: ${guess}`))
const testPass = await workflow('write-tests', { change, notes })
log(`Test: ${testPass.result}, ${testPass.added?.length ?? 0} added`)

const tested = ['ADDED', 'NOTHING TO ADD', 'FIXED'].includes(testPass.result)
const reason = tested ? '' : `Writing the missing tests did not finish cleanly: ${testPass.reason}`
return { result: tested ? 'BUILT' : 'UNFINISHED', reason, change, plan, notes, reviews, tests, build, testPass }
