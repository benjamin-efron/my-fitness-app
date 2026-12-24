export const meta = {
  name: 'build',
  description: 'Plan a change, or what to put right in one, review its spec until it passes, add the tests it missed, build it, write the tests the build missed, then run make check. Leaves the work uncommitted.',
  whenToUse: "To build something without the user, or to carry on with a change that isn't right or finished yet. Say what you want in your own words: a roadmap item, a bug, problems a review found, or the user's answer to a question. Start something new on a fresh branch.",
  phases: [
    { title: 'Plan', detail: 'One agent explores the app and writes an OpenSpec change, or updates one' },
    { title: 'Review', detail: 'review-spec checks the spec and another agent fixes it, for up to three reviews' },
    { title: 'Tests', detail: 'plan-tests adds the test cases the plan missed, if any' },
    { title: 'Build', detail: 'One agent builds the change, updates the maps and runs make check' },
    { title: 'Test', detail: 'write-tests adds the tests the build missed, and fixes the app once if they find bugs' },
    { title: 'Check', detail: 'One agent runs make check on the finished work, and reports what fails' },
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
    change: { type: 'string', description: 'The name of the OpenSpec change you wrote or updated, which is its folder in openspec/changes/. Empty if there is none.' },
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

const CHECK = {
  type: 'object',
  properties: {
    passed: { type: 'boolean', description: 'Whether make check finished and exited with 0' },
    output: { type: 'string', description: 'What make check printed, word for word. Leave out the package installation.' },
  },
  required: ['passed', 'output'],
}

const list = items => items.map(item => `- ${typeof item === 'string' ? item : JSON.stringify(item)}`).join('\n') || '- None'

if (!args) return { result: 'NOT STARTED', reason: 'Say what to build, or what to put right.' }
const task = typeof args === 'string' ? args : JSON.stringify(args)

// Only the user or a spec that doesn't pass review stops the work. Any other problem is listed
// here for whoever started this, who can run it again with what's left.
const problems = []

// Plan

phase('Plan')
const plan = await agent(
  `Plan this:

${task}

- If it names a roadmap item, the item in openspec/roadmap.md is the full request.
- If it's about a change that's already in openspec/changes/, update that one instead of starting another. Look at what's been built, including uncommitted work, and add a task for each thing left to do. Leave the rest of the plan alone if it's still right.`,
  { agentType: 'spec-writer', label: 'plan', schema: PLAN }
)
if (!plan) return { result: 'NOT PLANNED', reason: 'The planning agent failed or was stopped.' }
if (plan.needsUser) return { result: 'NEEDS USER', reason: plan.needsUser, plan }
if (!plan.change) return { result: 'NOT PLANNED', reason: 'The planning agent did not name a change.', plan }

// Review. Only a spec that passed, or a change that needs none, gets built.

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
  if (reviews.length === MAX_REVIEWS) {
    const left = review.blocking.length ? 'it still has blocking problems' : 'the last review did not cover every spec file'
    return { result: 'SPEC BLOCKED', reason: `The spec did not pass after ${MAX_REVIEWS} reviews: ${left}. This run built nothing.`, change, plan, notes, reviews }
  }
  // It missed a file and found nothing to fix, so have another reviewer look.
  if (!review.blocking.length) continue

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
  if (fix) notes.push(...fix.notes, ...fix.notFixed.map(problem => `Left as it was after review ${reviews.length}: ${problem}`))
}

// Tests

phase('Tests')
const tests = await workflow('plan-tests', change)
log(`Tests: ${tests.result}, ${tests.added.length} added`)
notes.push(...tests.notes)
if (tests.result === 'NOT DONE') {
  problems.push(`Adding test cases to tasks.md did not finish: ${tests.reason}`)
  notes.push('Check that tasks.md is valid.')
}

// Build

phase('Build')
const build = await agent(
  `Build the OpenSpec change ${change}. Some of it may be built already.

What was asked for, which the change now covers:
${task}

Notes from the agents before you:
${list([...notes, ...problems])}`,
  { agentType: 'builder', label: 'build', schema: BUILD }
)

if (build?.needsUser) return { result: 'NEEDS USER', reason: build.needsUser, problems, change, plan, notes, reviews, tests, build }
if (!build) problems.push('The building agent failed or was stopped. Check what it left.')
problems.push(...(build?.unfinished ?? []).map(part => `Not finished: ${part}`))

// Test

phase('Test')
notes.push(...problems, ...(build?.guesses ?? []).map(guess => `Guessed while building: ${guess}`))
if (build && !build.checkPassed) notes.push('make check did not pass when the builder finished.')
const testPass = await workflow('write-tests', { change, notes })
log(`Test: ${testPass.result}, ${testPass.added?.length ?? 0} added`)

if (!['ADDED', 'NOTHING TO ADD', 'FIXED'].includes(testPass.result)) {
  problems.push(`Writing the missing tests did not finish cleanly: ${testPass.reason}`)
}

// Check. The agents before this ran it on their own work, but this is the one that counts.

phase('Check')
const check = await agent(
  `Run \`make check\` in this checkout, and report whether it passes and what it prints. It can take several minutes, so give it time to finish. Change nothing and fix nothing, even if it fails.`,
  { label: 'make check', schema: CHECK }
)
log(`make check: ${check?.passed ? 'passed' : 'did not pass'}`)

const done = { problems, check, change, plan, notes, reviews, tests, build, testPass }
if (!check?.passed) {
  const why = check ? 'make check fails. Its output is in check.' : 'The agent running make check failed or was stopped, so nobody knows if it passes.'
  return { result: 'DO NOT MERGE', reason: `Do not merge this. ${why}`, ...done }
}
return { result: problems.length ? 'UNFINISHED' : 'BUILT', ...done }
