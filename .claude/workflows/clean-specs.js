export const meta = {
  name: 'clean-specs',
  description: 'Bring openspec/specs/ back in line with our spec guidelines: find what breaks them, plan the fixes as a task list, hand each task to its own agent, then check that no promise was lost. Leaves the work uncommitted.',
  whenToUse: "When the specs have drifted, or the spec guidelines have changed. Start on a fresh branch. With no arguments it covers every spec. Pass a request in your own words to narrow it, { request, planOnly: true } to stop at the task list, or { tasks } to carry out a list from an earlier run.",
  phases: [
    { title: 'Find', detail: 'review-spec checks each spec on its own, and one agent checks how the specs divide up the app' },
    { title: 'Plan', detail: 'One agent turns what was found into a task list. It fixes nothing' },
    { title: 'Fix', detail: 'One agent per task. Tasks that touch the same file never run together' },
    { title: 'Check', detail: 'review-spec checks the specs that changed, and one agent compares all of them with how they were. Blocking problems go back to Plan, for up to three rounds' },
  ],
}

// Each one is a plan, its fixes and a check.
const MAX_ROUNDS = 3

const strings = description => ({ type: 'array', items: { type: 'string' }, description })

const problemList = description => ({
  type: 'array',
  description,
  items: {
    type: 'object',
    properties: {
      where: { type: 'string', description: 'Every spec, requirement, scenario or piece of code it is about' },
      problem: { type: 'string', description: "What's wrong, and why it matters" },
      fix: { type: 'string', description: 'The smallest change that would fix it' },
    },
    required: ['where', 'problem', 'fix'],
  },
})

const SCOPE = {
  type: 'object',
  properties: {
    commit: { type: 'string', description: 'What git rev-parse HEAD prints' },
    uncommitted: strings('Each file under openspec/specs/ that git status --porcelain lists. Empty if there are none.'),
    allSpecs: strings('The name of every folder in openspec/specs/'),
    specs: strings('The ones from allSpecs that the request covers'),
  },
  required: ['commit', 'uncommitted', 'allSpecs', 'specs'],
}

const ORGANIZATION = {
  type: 'object',
  properties: {
    blocking: problemList('Problems that must be fixed. Empty if there are none.'),
    suggestions: problemList('Problems the planner can take or leave. Empty if there are none.'),
  },
  required: ['blocking', 'suggestions'],
}

const PLAN = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'What will be different about the specs, in a few sentences the user can judge the plan by' },
    tasks: {
      type: 'array',
      description: 'Empty if nothing is worth changing.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'A short name no other task has, such as split-program-builder' },
          title: { type: 'string', description: 'What the task gets done, in one line' },
          files: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
            description: 'Every file the task may change, create or delete, as a path from the root of the project, such as openspec/specs/my-gym/spec.md',
          },
          fixes: { type: 'array', items: { type: 'integer' }, description: 'The numbers of the problems it fixes' },
          outcome: { type: 'string', description: 'What has to be true when it is done, including where each promise that moves ends up. Not how to word it.' },
          after: strings('The ids of tasks that have to finish first. Empty if there are none. Tasks that share a file are kept apart without this.'),
        },
        required: ['id', 'title', 'files', 'fixes', 'outcome', 'after'],
      },
    },
    skipped: {
      type: 'array',
      description: 'Every blocking problem no task fixes. Suggestions can be left out without listing them.',
      items: {
        type: 'object',
        properties: {
          number: { type: 'integer', description: 'The number of the problem' },
          why: { type: 'string', description: 'Why nothing should change' },
        },
        required: ['number', 'why'],
      },
    },
    questions: strings('Decisions only the user can make, and what you assumed for now. Empty if there are none.'),
  },
  required: ['summary', 'tasks', 'skipped', 'questions'],
}

const FIX = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'What you changed, in a sentence or two' },
    changed: strings('The name of each spec you created or changed that still exists'),
    removed: strings('The name of each spec you deleted. Empty if none.'),
    cut: strings('Each promise you removed rather than moved, and the reason. Empty if none.'),
    notDone: strings('Each part of the task you did not finish, and why. Empty if it is all done.'),
    appProblems: strings('Where the app does not do what a spec says, or has a bug. Say which you confirmed. Empty if none.'),
    notes: strings('What the next agents should know. Empty if there is nothing.'),
  },
  required: ['summary', 'changed', 'removed', 'cut', 'notDone', 'appProblems', 'notes'],
}

const COMPARE = {
  type: 'object',
  properties: {
    compared: strings('The name of every spec that existed at the starting commit whose requirements and scenarios you each traced to where they are now'),
    blocking: problemList('Problems that must be fixed. Empty if there are none.'),
    suggestions: problemList('Smaller problems. Empty if there are none.'),
    appProblems: strings('Where the app does not do what a spec says, or has a bug. Say which you confirmed. Empty if none.'),
  },
  required: ['compared', 'blocking', 'suggestions', 'appProblems'],
}

const text = item => (typeof item === 'string' ? item : JSON.stringify(item))
const list = items => items.map(item => `- ${text(item)}`).join('\n') || '- None'
const numbered = items => items.map((item, i) => `${i + 1}. ${text(item)}`).join('\n') || 'None'
const specOf = file => file.match(/openspec\/specs\/([^/]+)\//)?.[1]

const options = typeof args === 'string' ? { request: args } : args ?? {}
const request = options.request || 'Clean up every spec.'
const givenTasks = options.tasks

// Everything found that isn't fixed yet. The planner gets all of it each round.
let open = []
const suggestionsLeft = []
const skipped = []
const questions = []
const appProblems = []
const notes = []
const plans = []
const fixes = []

// The reviews of single specs. One that didn't happen gets another try, and then is reported.
async function reviewSpecs(names, phaseTitle) {
  const found = await parallel(names.map(name => async () => {
    let review
    for (let tries = 0; tries < 2; tries++) {
      review = await workflow('review-spec', name)
      if (['PASSED', 'BLOCKED'].includes(review.result)) break
    }
    return { name, ...review }
  }))
  const blocking = []
  const suggestions = []
  const missed = []
  found.forEach((review, i) => {
    blocking.push(...(review?.blocking ?? []))
    suggestions.push(...(review?.suggestions ?? []))
    if (!['PASSED', 'BLOCKED'].includes(review?.result)) missed.push(names[i])
  })
  log(`${phaseTitle}: reviewed ${names.length - missed.length} of ${names.length} specs, ${blocking.length} blocking, ${suggestions.length} suggestions`)
  return { blocking, suggestions, missed }
}

// Find

phase('Find')
const scope = await agent(
  `Look at this checkout, and change nothing. Someone asked for this cleanup of the specs in openspec/specs/:

${givenTasks ? 'Clean up every spec.' : request}

Report which specs it covers. If it doesn't name or describe particular ones, it covers them all. If it asks for specs that don't exist yet, include the ones whose promises could move there.`,
  { label: 'scope', effort: 'low', schema: SCOPE }
)
if (!scope) return { result: 'NOT STARTED', reason: 'The agent that lists the specs failed or was stopped.' }
// The check at the end compares against the last commit, so it would blame this run for earlier edits.
if (scope.uncommitted.length) return { result: 'NOT STARTED', reason: `Commit or undo these first: ${scope.uncommitted.join(', ')}` }

if (!givenTasks) {
  // The planner weighs problems from different specs against each other, so it needs them all.
  const [reviews, organization] = await parallel([
    () => reviewSpecs(scope.specs, 'Find'),
    () => agent(
      `Review how the specs divide up the app.

The request: ${request}
Specs it covers: ${scope.specs.join(', ') || 'none that exist yet'}`,
      { agentType: 'spec-organization-reviewer', label: 'organization', phase: 'Find', schema: ORGANIZATION }
    ),
  ])
  if (!reviews || !organization) return { result: 'NOT PLANNED', reason: 'A review failed or was stopped, so the plan would have missed things.', scope }
  if (reviews.missed.length) return { result: 'NOT PLANNED', reason: `These specs could not be reviewed: ${reviews.missed.join(', ')}`, scope }
  log(`Organization: ${organization.blocking.length} blocking, ${organization.suggestions.length} suggestions`)
  open = [
    ...[...organization.blocking, ...reviews.blocking].map(problem => ({ blocking: true, ...problem })),
    ...[...organization.suggestions, ...reviews.suggestions].map(problem => ({ blocking: false, ...problem })),
  ]
}

// Plan

// Returns the tasks with their problems written out, so the agents that do them, and a later
// run that's given them, don't need the numbers.
async function makePlan(round) {
  phase('Plan')
  const plan = await agent(
    `Plan a cleanup of the specs.

The request: ${request}
Specs it covers: ${scope.specs.join(', ') || 'none that exist yet'}
${round > 1 ? `\nThis is round ${round}. Earlier rounds changed the specs already, and these problems are what's left. Plan only what they need.\n` : ''}
Problems found:
${numbered(open)}

Problems an earlier plan decided to leave alone:
${list(skipped)}

Notes from the agents before you:
${list(notes)}`,
    { agentType: 'spec-cleanup-planner', label: `plan ${round}`, phase: 'Plan', schema: PLAN }
  )
  if (!plan) return null
  plans.push(plan)
  questions.push(...plan.questions)

  const covered = new Set([...plan.tasks.flatMap(task => task.fixes), ...plan.skipped.map(skip => skip.number)])
  for (const { number, why } of plan.skipped) {
    if (open[number - 1]) skipped.push({ ...open[number - 1], leftAloneBecause: why })
  }
  const tasks = plan.tasks.map(({ fixes: numbers, ...task }) => ({
    ...task,
    problems: numbers.map(number => open[number - 1]).filter(Boolean),
  }))
  // A blocking problem the plan forgot stays open, so the next round gets it.
  open = open.filter((problem, i) => problem.blocking && !covered.has(i + 1))
  log(`Plan ${round}: ${tasks.length} tasks, ${plan.skipped.length} problems left alone, ${open.length} forgotten`)
  tasks.forEach(task => log(`  ${task.id}: ${task.title}`))
  return tasks
}

// Fix

// The tasks that can run now: nothing they wait for is left, and no two share a file.
function nextWave(left) {
  const taken = new Set()
  const wave = []
  for (const task of left) {
    if ((task.after ?? []).some(id => left.some(other => other !== task && other.id === id))) continue
    if (task.files.some(file => taken.has(file))) continue
    task.files.forEach(file => taken.add(file))
    wave.push(task)
  }
  // Tasks that wait for each other would never start, so begin with one of them.
  return wave.length ? wave : left.slice(0, 1)
}

// Returns the names of the specs to review. What didn't get done goes back in `open`.
async function runTasks(tasks, round) {
  phase('Fix')
  let left = [...tasks]
  const failed = new Set()
  const toReview = new Set()
  const reopen = (task, why) => {
    failed.add(task.id)
    open.push({ blocking: true, where: task.files.join(', '), problem: `This task was not finished: ${JSON.stringify(task)}`, fix: `Finish it. ${why}` })
  }

  while (left.length) {
    const wave = nextWave(left)
    left = left.filter(task => !wave.includes(task))
    // If a new spec didn't get written, deleting what was meant to move there would lose it.
    const ready = wave.filter(task => {
      const missing = (task.after ?? []).filter(id => failed.has(id))
      if (missing.length) reopen(task, `It was not started, because it needs ${missing.join(', ')}.`)
      return !missing.length
    })
    const earlier = [...notes]
    const results = await parallel(ready.map(task => () => agent(
      `Do this task from a plan to clean up the specs.

${task.title}

Files you may change:
${list(task.files)}

When it's done: ${task.outcome}

The problems it fixes:
${list(task.problems ?? [])}

The specs as they were before the cleanup are in Git, at ${scope.commit}.

Notes from the agents before you:
${list(earlier)}`,
      { agentType: 'spec-cleanup-writer', label: task.id, phase: 'Fix', schema: FIX }
    )))
    ready.forEach((task, i) => {
      const fix = results[i]
      task.files.map(specOf).filter(Boolean).forEach(name => toReview.add(name))
      if (!fix) return reopen(task, 'Its agent failed or was stopped, and may have left it half done.')
      fixes.push({ round, task: task.id, ...fix })
      notes.push(...fix.notes)
      appProblems.push(...fix.appProblems)
      fix.changed.forEach(name => toReview.add(name))
      fix.removed.forEach(name => toReview.delete(name))
      if (fix.notDone.length) reopen(task, `What's left: ${fix.notDone.join(' ')}`)
    })
  }
  log(`Fix: ${tasks.length - failed.size} of ${tasks.length} tasks done`)
  return [...toReview]
}

// Check

// Waits for every task, because halfway through a move a promise is in two specs, or in none.
async function check(names) {
  phase('Check')
  const compare = () => agent(
    `Compare the specs with how they were at commit ${scope.commit}, before the cleanup.

What the cleanup removed on purpose, and why:
${list(fixes.flatMap(fix => fix.cut))}

Problems it decided to leave alone:
${list(skipped)}`,
    { agentType: 'spec-cleanup-reviewer', label: 'nothing lost', phase: 'Check', schema: COMPARE }
  )
  const [reviews, comparison] = await parallel([() => reviewSpecs(names, 'Check'), compare])

  const unchecked = reviews ? reviews.missed.map(name => `${name} was not reviewed against the guidelines.`) : ['The specs were not reviewed against the guidelines.']
  if (comparison) {
    const notCompared = scope.allSpecs.filter(name => !comparison.compared.includes(name))
    if (notCompared.length) unchecked.push(`Nobody confirmed that these specs kept their promises: ${notCompared.join(', ')}`)
    appProblems.push(...comparison.appProblems)
  } else {
    unchecked.push('Nobody confirmed that the specs kept their promises, because that agent failed or was stopped.')
  }
  const blocking = [...(comparison?.blocking ?? []), ...(reviews?.blocking ?? [])]
  log(`Check: ${blocking.length} blocking, ${unchecked.length} not checked`)
  // Suggestions don't start another round, or there would always be another nitpick.
  suggestionsLeft.push(...(comparison?.suggestions ?? []), ...(reviews?.suggestions ?? []))
  open.push(...blocking.map(problem => ({ blocking: true, ...problem })))
  return unchecked
}

let unchecked = []
let stopped = ''
const seen = new Set()

for (let round = 1; round <= MAX_ROUNDS; round++) {
  const tasks = round === 1 && givenTasks ? givenTasks : await makePlan(round)
  if (!tasks) {
    stopped = 'The planning agent failed or was stopped.'
    break
  }
  if (options.planOnly) return { result: 'PLANNED', summary: plans[0]?.summary, tasks, skipped, forgotten: open, questions, scope }
  if (!tasks.length) break

  const names = await runTasks(tasks, round)
  names.forEach(name => seen.add(name))
  fixes.flatMap(fix => fix.removed).forEach(name => { if (!names.includes(name)) seen.delete(name) })
  // Anything an earlier check missed is still unchecked, so take those specs again too.
  const again = unchecked.length ? [...seen] : names
  suggestionsLeft.length = 0
  unchecked = await check(again)
  if (!open.length) break
}

const problems = [
  ...(stopped ? [stopped] : []),
  ...open.map(problem => `Not fixed: ${JSON.stringify(problem)}`),
  ...skipped.filter(problem => problem.blocking).map(problem => `Left alone on purpose: ${JSON.stringify(problem)}`),
  ...unchecked,
]
const done = { problems, questions, appProblems, suggestionsLeft, plans, fixes, scope }
if (stopped && !fixes.length) return { result: 'NOT PLANNED', reason: stopped, ...done }
if (problems.length) return { result: 'UNFINISHED', ...done }
return { result: fixes.length ? 'CLEANED' : 'NOTHING TO CLEAN', ...done }
