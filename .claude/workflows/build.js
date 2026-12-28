export const meta = {
  name: 'build',
  description: 'Plan a change, or what to put right in one, review its spec until it passes, add the tests it missed, build it, review and correct what was built, write the tests the build missed, check the security of what changed after its last review, then run make check. Leaves the work uncommitted.',
  whenToUse: "To build something without the user, or to carry on with a change that isn't right or finished yet. Pass { project, task }: the project is mobile or backend, and the task is what you want in your own words, such as a roadmap item, a bug, problems a review found, or the user's answer to a question. For something both projects need, run it once for each. Start something new on a fresh branch.",
  phases: [
    { title: 'Plan', detail: 'One agent explores the project and writes an OpenSpec change, or updates one' },
    { title: 'Review-Plan', detail: 'review-spec checks the spec and another agent fixes it, for up to three reviews' },
    { title: 'Plan-Tests', detail: 'plan-tests adds the test cases the plan missed, if any' },
    { title: 'Build', detail: 'One agent builds the change, updates the maps if it is in the app, and runs make check' },
    { title: 'Review-Build', detail: 'review-build checks the code against the spec and looks for bugs and security problems, and sends what it finds back to Build, for up to three reviews' },
    { title: 'Write-Tests', detail: 'write-tests adds the tests the build missed, and fixes the code once if they find bugs' },
    { title: 'Security', detail: 'If the code may have changed since its last security review, one more agent looks at it' },
    { title: 'Check', detail: 'One agent runs make check on the finished work, and reports what fails' },
  ],
}

// For the spec, and again for the code.
const MAX_REVIEWS = 3

const strings = description => ({ type: 'array', items: { type: 'string' }, description })

const NEEDS_USER = {
  type: 'string',
  description: 'What you need from the user, and why you had to stop. Empty if you did not have to stop.',
}

const NOTES = strings(
  'What the next agents should know and the files of the change do not say: surprises, and anything you are unsure about. Empty if there is nothing.'
)

const BUGS = strings('Bugs you noticed in the code that are not part of this change. Say which you confirmed. Empty if none.')

const PLAN = {
  type: 'object',
  properties: {
    change: { type: 'string', description: 'The name of the OpenSpec change you wrote or updated, which is its folder in openspec/changes/ of the project. Empty if there is none.' },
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
    maps: { type: 'string', description: 'What you changed in the maps, or that you compared them and they still match. Say so if the project has none.' },
    guesses: strings('Anything you had to guess because the plan did not say. Empty if none.'),
    reviewAnswers: strings('For each problem a review found: what it was, whether you fixed it, ignored it, put it on the roadmap or disagree with it, and why. Empty if you were given none.'),
    bugs: BUGS,
    needsUser: NEEDS_USER,
  },
  required: ['summary', 'checkPassed', 'unfinished', 'maps', 'guesses', 'reviewAnswers', 'bugs', 'needsUser'],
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

const { project, task: request } = args ?? {}
// Each project has its own folder, and its own specs in openspec/ there. Guessing which one is
// meant could put a change in the wrong one.
if (!['mobile', 'backend'].includes(project)) return {
  result: 'NOT STARTED',
  reason: "Say which project it is for: { project: 'mobile', task } or { project: 'backend', task }.",
}
if (!request) return { result: 'NOT STARTED', reason: 'Say what to build, or what to put right, as { project, task }.' }
const task = typeof request === 'string' ? request : JSON.stringify(request)

// Only the user or a spec that doesn't pass review stops the work. Any other problem is listed
// here for whoever started this, who can run it again with what's left.
const problems = []

// Plan

phase('Plan')
const plan = await agent(
  `Plan this, for the project ${project}:

${task}

- If it names a roadmap item, the item in ${project}/openspec/roadmap.md is the full request.
- If it's about a change that's already in ${project}/openspec/changes/, update that one instead of starting another. Look at what's been built, including uncommitted work, and add a task for each thing left to do. Leave the rest of the plan alone if it's still right.`,
  { agentType: 'spec-writer', label: 'plan', schema: PLAN }
)
if (!plan) return { result: 'NOT PLANNED', reason: 'The planning agent failed or was stopped.' }
if (plan.needsUser) return { result: 'NEEDS USER', reason: plan.needsUser, plan }
if (!plan.change) return { result: 'NOT PLANNED', reason: 'The planning agent did not name a change.', plan }

// Review-Plan. Only a spec that passed, or a change that needs none, gets built.

const { change } = plan
const notes = [...plan.notes]
const reviews = []

while (true) {
  phase('Review-Plan')
  const review = await workflow('review-spec', { project, name: change })
  reviews.push(review)
  log(`Plan review ${reviews.length} of ${MAX_REVIEWS}: ${review.result}, ${review.blocking.length} blocking`)

  if (review.result === 'PASSED') break
  if (review.result === 'NO SPECS') {
    notes.push('This change has no spec files on purpose: its .openspec.yaml sets skip_specs, because no spec has to change.')
    break
  }
  if (reviews.length === MAX_REVIEWS) {
    const left = review.blocking.length ? 'it still has blocking problems' : 'the last review did not cover every spec file'
    return { result: 'SPEC BLOCKED', reason: `The spec did not pass after ${MAX_REVIEWS} reviews: ${left}. This run built nothing.`, project, change, plan, notes, reviews }
  }
  // It missed a file and found nothing to fix, so have another reviewer look.
  if (!review.blocking.length) continue

  const fix = await agent(
    `Fix the spec of the OpenSpec change ${change}, in the project ${project}.

Blocking problems:
${list(review.blocking)}

Suggestions:
${list(review.suggestions)}

Notes from the agents before you:
${list(notes)}`,
    { agentType: 'spec-fixer', label: `fix ${reviews.length}`, phase: 'Review-Plan', schema: FIX }
  )
  if (fix) notes.push(...fix.notes, ...fix.notFixed.map(problem => `Left as it was after review ${reviews.length}: ${problem}`))
}

// Plan-Tests

phase('Plan-Tests')
const tests = await workflow('plan-tests', { project, change })
log(`Plan-Tests: ${tests.result}, ${tests.added.length} added`)
notes.push(...tests.notes)
if (tests.result === 'NOT DONE') {
  problems.push(`Adding test cases to tasks.md did not finish: ${tests.reason}`)
  notes.push('Check that tasks.md is valid.')
}

// Build, and Review-Build, which sends what it finds back to Build. From here on the spec is what
// counts, not the request it came from, so nobody is given the request.

const builds = []
const buildReviews = []
const answers = []

async function runBuild(review) {
  phase('Build')
  const found = review
    ? `

It was built, and then reviewed. Deal with what the review found, as "After a review" in your instructions says.

Blocking problems:
${list(review.blocking)}

Suggestions:
${list(review.suggestions)}`
    : ''
  const build = await agent(
    `Build the OpenSpec change ${change}, in the project ${project}. Some of it may be built already.${found}

Notes from the agents before you:
${list([...notes, ...problems])}`,
    { agentType: 'builder', label: review ? `build after review ${buildReviews.length}` : 'build', phase: 'Build', schema: BUILD }
  )
  if (!build) return null
  builds.push(build)
  notes.push(...build.guesses.map(guess => `Guessed while building: ${guess}`))
  answers.push(...build.reviewAnswers)
  return build
}

let build = await runBuild()
let blocked = false
// The last security review, or null if the code may have changed since.
let security = null

while (build && !build.needsUser) {
  phase('Review-Build')
  const review = await workflow('review-build', {
    project,
    change,
    answers: [...answers, ...build.unfinished.map(part => `Not finished: ${part}`)],
  })
  buildReviews.push(review)
  security = review.security
  log(`Build review ${buildReviews.length} of ${MAX_REVIEWS}: ${review.result}, ${review.blocking.length} blocking, ${review.suggestions.length} suggestions`)

  if (buildReviews.length === MAX_REVIEWS && review.result !== 'PASSED') {
    blocked = review.blocking.length > 0
    problems.push(
      ...review.blocking.map(problem => `Still wrong after ${MAX_REVIEWS} reviews: ${JSON.stringify(problem)}`),
      ...(review.result === 'NOT REVIEWED' ? [`The last review of the code did not finish: ${review.reason}`] : [])
    )
    break
  }
  if (review.blocking.length || review.suggestions.length) {
    build = await runBuild(review)
    security = null
  }
  if (!build && review.blocking.length) {
    blocked = true
    problems.push(...review.blocking.map(problem => `Found in review, and maybe not fixed: ${JSON.stringify(problem)}`))
  }
  // Suggestions get one more build but no more reviews, or there would always be another nitpick.
  if (review.result === 'PASSED') break
}

if (build?.needsUser) {
  // It stopped before anyone looked at its last code, so say what's known to be wrong with it.
  const last = buildReviews.at(-1)
  problems.push(
    'The code has not had its last security review. Do not merge it.',
    ...(last?.blocking ?? []).map(problem => `Found in the last review, and maybe not fixed: ${JSON.stringify(problem)}`)
  )
  return { result: 'NEEDS USER', reason: `Do not merge what is built so far: see problems. ${build.needsUser}`, problems, security, project, change, plan, notes, reviews, tests, builds, buildReviews }
}
if (!build) problems.push('The building agent failed or was stopped. Check what it left.')
problems.push(...(build?.unfinished ?? []).map(part => `Not finished: ${part}`))

// Write-Tests. Code that still has to change isn't worth writing more tests for.

let testPass = null
if (blocked) {
  problems.push('Skipped Write-Tests, because the code may still have blocking problems.')
} else {
  phase('Write-Tests')
  notes.push(...problems)
  if (build && !build.checkPassed) notes.push('make check did not pass when the builder finished.')
  testPass = await workflow('write-tests', { project, change, notes })
  log(`Write-Tests: ${testPass.result}, ${testPass.added?.length ?? 0} added`)

  // Unless it only added tests, it may have changed the code.
  if (!['ADDED', 'NOTHING TO ADD'].includes(testPass.result)) security = null
  if (!['ADDED', 'NOTHING TO ADD', 'FIXED'].includes(testPass.result)) {
    problems.push(`Writing the missing tests did not finish cleanly: ${testPass.reason}`)
  }
}

// Security. Every other leftover is for whoever started this to judge, but only the user can accept a
// security problem, so what's finished always has a security review of its own.

if (!security?.reviewed) {
  phase('Security')
  const review = await workflow('review-build', { project, change, answers, securityOnly: true })
  buildReviews.push(review)
  security = review.security
  log(`Security review of the finished code: ${review.result}, ${security.blocking.length} blocking`)
  problems.push(...security.blocking.map(problem => `Security problem in the finished code: ${JSON.stringify(problem)}`))
}

// Check. The agents before this ran it on their own work, but this is the one that counts.

phase('Check')
const check = await agent(
  `Run \`make check\` at the top of this checkout, which covers every project, and report whether it passes and what it prints. It can take several minutes, so give it time to finish. Change nothing and fix nothing, even if it fails.`,
  { label: 'make check', schema: CHECK }
)
log(`make check: ${check?.passed ? 'passed' : 'did not pass'}`)

const done = { problems, security, check, project, change, plan, notes, reviews, tests, builds, buildReviews, testPass }
const why = []
if (!security.reviewed) why.push('The security review of the finished code failed or was stopped, so nobody knows if it is safe.')
if (security.blocking.length) why.push('It has security problems, listed in security. Only the user can accept one.')
if (!check) why.push('The agent running make check failed or was stopped, so nobody knows if it passes.')
if (check && !check.passed) why.push('make check fails. Its output is in check.')
if (why.length) return { result: 'DO NOT MERGE', reason: `Do not merge this. ${why.join(' ')}`, ...done }
return { result: problems.length ? 'UNFINISHED' : 'BUILT', ...done }
