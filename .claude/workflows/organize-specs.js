export const meta = {
  name: 'organize-specs',
  description: 'Check that a project has the right set of specs, with each promise in the right one, and plan the moves that would fix it. Given a plan the user approved, make the moves and check that no promise was lost. Leaves the work uncommitted.',
  whenToUse: 'When promises may be missing or in the wrong spec, or the guidelines about what needs a spec have changed. Pass { project }, which is mobile or backend. Without a plan it changes nothing: it returns one for the user to approve. Then pass { plan }, the way they approved it. Add a request in your own words to narrow what it looks at. For how a spec is written, use tidy-specs.',
  phases: [
    { title: 'Find', detail: 'One agent compares all the specs with the code. Often there is nothing worth changing' },
    { title: 'Plan', detail: 'One agent plans the moves, and the run stops for the user to approve them' },
    { title: 'Move', detail: 'One agent per move. Moves that touch the same file never run together' },
    { title: 'Check', detail: 'One agent checks that the moves fixed what they were for, and one that no promise was lost. What they find goes back to be planned, for up to three rounds' },
  ],
}

// Each one makes moves and checks them. Only the first makes the moves the user approved. The
// others put right what it got wrong.
const MAX_ROUNDS = 3

const strings = description => ({ type: 'array', items: { type: 'string' }, description })

// Only bare names, because they're compared with each other below.
const specNames = description => ({ type: 'array', items: { type: 'string', pattern: '^[a-z0-9-]+$' }, description })

const problemList = description => ({
  type: 'array',
  description,
  items: {
    type: 'object',
    properties: {
      where: { type: 'string', description: 'Every spec, requirement, scenario or piece of code it is about' },
      problem: { type: 'string', description: "What's wrong, and who it would mislead or how" },
      fix: { type: 'string', description: 'The smallest change that would fix it' },
    },
    required: ['where', 'problem', 'fix'],
  },
})

const ORGANIZATION = {
  type: 'object',
  properties: {
    specs: specNames('The name of every folder in openspec/specs/ of the project, found by searching before you read any'),
    specsRead: specNames('The names from specs whose spec.md you read in full'),
    capabilities: strings('Each capability you found in the code, and the spec that holds its promises, or "none"'),
    problems: problemList('Medium or larger problems, as your instructions define them. Empty if there are none, which is a normal result.'),
    unrelated: problemList('Only when you are checking moves: medium or larger problems that have nothing to do with them. Empty otherwise.'),
  },
  required: ['specs', 'specsRead', 'capabilities', 'problems', 'unrelated'],
}

const PLAN = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'What will be different about the set of specs, in a few sentences the user can judge the plan by' },
    moves: {
      type: 'array',
      description: 'Empty if nothing is worth changing.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'A short name no other move has, such as split-program-builder' },
          title: { type: 'string', description: 'What the move does, in one line' },
          files: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
            description: 'Every file the move may change, create or delete, as a path from the top of the repo, such as mobile/openspec/specs/my-gym/spec.md',
          },
          fixes: { type: 'array', items: { type: 'integer' }, description: 'The numbers of the problems it fixes' },
          outcome: { type: 'string', description: 'What has to be true when it is done, including where each promise that moves ends up. Not how to word it.' },
          after: strings('The ids of moves that have to finish first. Empty if there are none. Moves that share a file are kept apart without this.'),
        },
        required: ['id', 'title', 'files', 'fixes', 'outcome', 'after'],
      },
    },
    leftAlone: {
      type: 'array',
      description: 'Every problem no move fixes.',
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
  required: ['summary', 'moves', 'leftAlone', 'questions'],
}

const START = {
  type: 'object',
  properties: {
    commit: { type: 'string', description: 'What git rev-parse HEAD prints' },
    uncommitted: strings('Each file in the openspec/specs/ of the project that git status --porcelain lists. Empty if there are none.'),
    specs: specNames('The name of every folder in the openspec/specs/ of the project'),
  },
  required: ['commit', 'uncommitted', 'specs'],
}

const MOVE = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'What you changed, in a sentence or two' },
    changed: specNames('The name of each spec you created or changed that still exists'),
    removed: specNames('The name of each spec you deleted. Empty if none.'),
    cut: strings('Each promise you removed rather than moved, and the reason. Empty if none.'),
    notDone: strings('Each part of the move you did not finish, and why. Empty if it is all done.'),
    appProblems: strings('Where the code does not do what a spec says, or has a bug. Say which you confirmed. Empty if none.'),
    notes: strings('What the next agents should know. Empty if there is nothing.'),
  },
  required: ['summary', 'changed', 'removed', 'cut', 'notDone', 'appProblems', 'notes'],
}

const COMPARE = {
  type: 'object',
  properties: {
    compared: specNames('The name of every spec that existed at the starting commit whose requirements and scenarios you each traced to where they are now'),
    newPromises: {
      type: 'array',
      description: 'One for every spec that is new or changed, as it is now, even if it has no promises the old specs did not have.',
      items: {
        type: 'object',
        properties: {
          spec: { type: 'string', pattern: '^[a-z0-9-]+$', description: 'Only the name of the spec' },
          keptBy: { type: 'string', description: 'Each promise the old specs did not have, and the code that keeps it. "None" if there are no new promises.' },
        },
        required: ['spec', 'keptBy'],
      },
    },
    problems: problemList('Problems that must be fixed, as your instructions define them. Empty if there are none.'),
    appProblems: strings('Where the code does not do what a spec says, or has a bug. Say which you confirmed. Empty if none.'),
  },
  required: ['compared', 'newPromises', 'problems', 'appProblems'],
}

const text = item => (typeof item === 'string' ? item : JSON.stringify(item))
const list = items => items.map(item => `- ${text(item)}`).join('\n') || '- None'
const numbered = items => items.map((item, i) => `${i + 1}. ${text(item)}`).join('\n') || 'None'

const options = args ?? {}
const approved = options.plan
const project = approved?.project ?? options.project
// Each project has its own folder, and its own specs in openspec/ there. Guessing which one is
// meant could put a change in the wrong one.
if (!['mobile', 'backend'].includes(project)) return {
  result: 'NOT STARTED',
  reason: "Say which project it is for: { project: 'mobile' } or { project: 'backend' }.",
}
const request = approved?.request || options.request || 'Check all the specs.'

// What a review of the organization didn't look at. Finding nothing only counts if it looked.
function notLookedAt({ specs, specsRead, capabilities }) {
  const unread = specs.filter(name => !specsRead.includes(name))
  return [
    ...(specs.length ? [] : ['It found no specs.']),
    ...(unread.length ? [`It did not read ${unread.join(', ')}.`] : []),
    ...(capabilities.length ? [] : ['It did not list what the project does.']),
  ]
}

// Returns the moves with their problems written out, so the agents that make them, and a later
// run that's given them, don't need the numbers.
async function makePlan(problems, instructions, label) {
  phase('Plan')
  const plan = await agent(
    `${instructions}

The project: ${project}

The request: ${request}

Problems found:
${numbered(problems)}`,
    { agentType: 'spec-organization-planner', label, phase: 'Plan', schema: PLAN }
  )
  if (!plan) return null
  const moves = plan.moves.map(({ fixes, ...move }) => ({ ...move, problems: fixes.map(number => problems[number - 1]).filter(Boolean) }))
  const fixed = new Set(plan.moves.flatMap(move => move.fixes))
  const reasons = new Map(plan.leftAlone.map(({ number, why }) => [number, why]))
  const leftAlone = []
  const forgotten = []
  problems.forEach((problem, i) => {
    if (fixed.has(i + 1)) return
    if (reasons.has(i + 1)) leftAlone.push({ ...problem, leftAloneBecause: reasons.get(i + 1) })
    else forgotten.push(problem)
  })
  log(`Plan: ${moves.length} moves, ${leftAlone.length} problems left alone, ${forgotten.length} forgotten`)
  moves.forEach(move => log(`  ${move.id}: ${move.title}`))
  return { summary: plan.summary, moves, leftAlone, forgotten, questions: plan.questions }
}

// Without a plan, find what's wrong, plan it, and stop. Where promises belong is the user's call.

if (!approved) {
  phase('Find')
  const review = await agent(
    `Review whether these are the right specs for the project ${project}.

The request: ${request}`,
    { agentType: 'spec-organization-reviewer', label: 'organization', schema: ORGANIZATION }
  )
  if (!review) return { result: 'NOT PLANNED', reason: 'The reviewing agent failed or was stopped.' }
  const gaps = notLookedAt(review)
  if (gaps.length) return { result: 'NOT PLANNED', reason: `The review was not complete. ${gaps.join(' ')}`, problems: review.problems }
  log(`Find: ${review.capabilities.length} capabilities, ${review.problems.length} problems`)
  if (!review.problems.length) return { result: 'NOTHING TO CHANGE' }

  const plan = await makePlan(review.problems, 'Plan the moves that put the specs right.', 'plan')
  if (!plan) return { result: 'NOT PLANNED', reason: 'The planning agent failed or was stopped.', problems: review.problems }
  const { summary, moves, leftAlone, forgotten, questions } = plan
  if (!moves.length && forgotten.length) return { result: 'NOT PLANNED', reason: 'The plan says nothing about some problems.', problems: forgotten }
  return {
    result: moves.length ? 'NEEDS APPROVAL' : 'NOTHING TO CHANGE',
    summary,
    // Found, but the plan says nothing about them, so nobody has decided to leave them.
    problems: forgotten,
    plan: { project, request, moves, leftAlone },
    questions,
  }
}

if (!Array.isArray(approved.moves) || !approved.moves.length) return { result: 'NOT STARTED', reason: 'The plan has no moves.' }

// Move

phase('Move')
// Several agents share this checkout, so the packages have to be there before they start.
const start = await agent(
  `If this checkout has no node_modules folder, run \`npm ci\`. Then report on the specs in ${project}/openspec/specs/. Change nothing else.`,
  { label: 'start', effort: 'low', schema: START }
)
if (!start) return { result: 'NOT STARTED', reason: 'The agent that looks at the checkout failed or was stopped.' }
// The check compares with the last commit, so it would blame this run for earlier edits.
if (start.uncommitted.length) return { result: 'NOT STARTED', reason: `Commit or undo these first: ${start.uncommitted.join(', ')}` }

let open = []
const leftAlone = [...(approved.leftAlone ?? [])]
const made = []
const changed = new Set()
const notes = []
const questions = []
const appProblems = []
const unrelated = []

// The moves that can run now: nothing they wait for is left, and no two share a file.
function nextWave(left) {
  const taken = new Set()
  const wave = []
  for (const move of left) {
    if ((move.after ?? []).some(id => left.some(other => other !== move && other.id === id))) continue
    if (move.files.some(file => taken.has(file))) continue
    move.files.forEach(file => taken.add(file))
    wave.push(move)
  }
  // Moves that wait for each other would never start, so begin with one of them.
  return wave.length ? wave : left.slice(0, 1)
}

// What doesn't get done goes in `open`.
async function makeMoves(moves, round) {
  phase('Move')
  let left = [...moves]
  const failed = new Set()
  const reopen = (move, why) => {
    failed.add(move.id)
    open.push({ where: move.files.join(', '), problem: `This move was not finished: ${JSON.stringify(move)}`, fix: `Finish it. ${why}` })
  }

  while (left.length) {
    const wave = nextWave(left)
    left = left.filter(move => !wave.includes(move))
    // If a new spec didn't get written, deleting what was meant to move there would lose it.
    const ready = wave.filter(move => {
      const missing = (move.after ?? []).filter(id => failed.has(id))
      if (missing.length) reopen(move, `It was not started, because it needs ${missing.join(', ')}.`)
      return !missing.length
    })
    const earlier = [...notes]
    const results = await parallel(ready.map(move => () => agent(
      `Make this move from a plan to reorganize the specs of the project ${project}.

${move.title}

Files you may change:
${list(move.files)}

When it's done: ${move.outcome}

The problems it fixes:
${list(move.problems ?? [])}

The specs as they were before any moves are in Git, at ${start.commit}.

Notes from the agents before you:
${list(earlier)}`,
      { agentType: 'spec-cleanup-writer', label: move.id, phase: 'Move', schema: MOVE }
    )))
    ready.forEach((move, i) => {
      const result = results[i]
      if (!result) return reopen(move, 'Its agent failed or was stopped, and may have left it half done.')
      made.push({ round, move: move.id, title: move.title, ...result })
      notes.push(...result.notes)
      appProblems.push(...result.appProblems)
      result.changed.forEach(name => changed.add(name))
      result.removed.forEach(name => changed.delete(name))
      if (result.notDone.length) reopen(move, `What's left: ${result.notDone.join(' ')}`)
    })
  }
  log(`Move: ${moves.length - failed.size} of ${moves.length} done`)
}

// Waits for every move, because halfway through one a promise is in two specs, or in none.
// Returns what nobody managed to check.
async function check() {
  phase('Check')
  const [organization, comparison] = await parallel([
    () => agent(
      `Agents just moved promises between the specs of the project ${project}. Check that it worked. Report under "problems" only what these moves were meant to fix and didn't, or what they caused. Put anything else that's medium-sized or larger under "unrelated".

The request: ${request}

The moves the user approved:
${list(approved.moves)}

Problems left alone on purpose, so don't report them again:
${list(leftAlone)}`,
      { agentType: 'spec-organization-reviewer', label: 'moves worked', phase: 'Check', schema: ORGANIZATION }
    ),
    () => agent(
      `Compare all the specs of the project ${project} with how they were at commit ${start.commit}, before agents reorganized them.

What they removed on purpose, and why:
${list(made.flatMap(move => move.cut))}`,
      { agentType: 'spec-cleanup-reviewer', label: 'nothing lost', phase: 'Check', schema: COMPARE }
    ),
  ])

  const unchecked = []
  if (organization) {
    open.push(...organization.problems)
    unrelated.push(...organization.unrelated)
    const gaps = notLookedAt(organization)
    const unread = [...changed].filter(name => !organization.specsRead.includes(name))
    if (unread.length) gaps.push(`It did not read what the moves changed: ${unread.join(', ')}.`)
    if (gaps.length) unchecked.push(`The check that the moves worked was not complete. ${gaps.join(' ')}`)
  } else {
    unchecked.push('Nobody confirmed that the moves fixed what they were for, because that agent failed or was stopped.')
  }
  if (comparison) {
    open.push(...comparison.problems)
    appProblems.push(...comparison.appProblems)
    const missed = start.specs.filter(name => !comparison.compared.includes(name))
    if (missed.length) unchecked.push(`Nobody confirmed that these specs kept their promises: ${missed.join(', ')}`)
    const untraced = [...changed].filter(name => !comparison.newPromises.some(({ spec }) => spec === name))
    if (untraced.length) unchecked.push(`Nobody confirmed that the code keeps any new promises in: ${untraced.join(', ')}`)
  } else {
    unchecked.push('Nobody confirmed that the specs kept their promises, because that agent failed or was stopped.')
  }
  log(`Check: ${open.length} problems, ${unchecked.length} things not checked`)
  return unchecked
}

let unchecked = []
const problems = []
let moves = approved.moves

for (let round = 1; ; round++) {
  await makeMoves(moves, round)
  unchecked = await check()
  if (!open.length || round === MAX_ROUNDS) break

  const plan = await makePlan(
    open,
    `The user approved some moves, and agents made them. These problems are what's left. Plan only what it takes to finish the approved moves and repair what they broke. The user hasn't approved anything else.

The approved moves:
${list(approved.moves)}

The specs as they were before are in Git, at ${start.commit}.

Notes from the agents before you:
${list(notes)}`,
    `plan ${round + 1}`
  )
  if (!plan) {
    problems.push('The planning agent failed or was stopped.')
    break
  }
  questions.push(...plan.questions)
  // Unlike what the approved plan left alone, the user hasn't seen these.
  leftAlone.push(...plan.leftAlone)
  problems.push(...plan.leftAlone.map(problem => `Left alone: ${JSON.stringify(problem)}`))
  open = plan.forgotten
  moves = plan.moves
  if (!moves.length) break
}

problems.push(...open.map(problem => `Not fixed: ${JSON.stringify(problem)}`), ...unchecked)
return { result: problems.length ? 'UNFINISHED' : 'ORGANIZED', problems, questions, changed: [...changed], unrelated, appProblems, made }
