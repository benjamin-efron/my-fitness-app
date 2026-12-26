export const meta = {
  name: 'tidy-specs',
  description: 'Bring how specs are written back in line with our spec guidelines, one spec at a time, without changing what they promise. Fixes only what review-spec blocks on, so changing nothing is common. Leaves the work uncommitted.',
  whenToUse: 'When the guidelines about writing specs have changed, or after organize-specs. Pass the name of a spec in openspec/specs/, or a list of names. With no arguments it covers them all. For promises that are missing or in the wrong spec, use organize-specs.',
  phases: [
    { title: 'Review', detail: 'review-spec checks each spec. Ones with nothing blocking are done' },
    { title: 'Tidy', detail: 'One agent per spec fixes what blocked, and is checked again, for up to three rounds. Problems that involve another spec are reported, not fixed' },
  ],
}

const MAX_ROUNDS = 3

const strings = description => ({ type: 'array', items: { type: 'string' }, description })

const START = {
  type: 'object',
  properties: {
    commit: { type: 'string', description: 'What git rev-parse HEAD prints' },
    uncommitted: strings('Each file under openspec/specs/ that git status --porcelain lists. Empty if there are none.'),
    specs: strings('The name of every folder in openspec/specs/'),
  },
  required: ['commit', 'uncommitted', 'specs'],
}

const TIDY = {
  type: 'object',
  properties: {
    changed: { type: 'boolean', description: 'Whether you changed the spec' },
    summary: { type: 'string', description: 'What you changed, in a sentence or two. Empty if nothing.' },
    cut: strings('Each promise you removed, and the reason. Empty if none.'),
    borders: strings('Each problem you left because it involves another spec: which specs, and what is wrong. Empty if none.'),
    leftAlone: strings('Each other problem you did not fix, and why. Empty if none.'),
    appProblems: strings('Where the app does not do what the spec says, or has a bug. Say which you confirmed. Empty if none.'),
  },
  required: ['changed', 'summary', 'cut', 'borders', 'leftAlone', 'appProblems'],
}

const COMPARE = {
  type: 'object',
  properties: {
    compared: strings('The name of every spec whose requirements and scenarios you each traced to where they are now'),
    problems: {
      type: 'array',
      description: 'Problems that must be fixed, as your instructions define them. Empty if there are none.',
      items: {
        type: 'object',
        properties: {
          where: { type: 'string', description: 'The requirement or scenario' },
          problem: { type: 'string', description: 'What was lost, changed, invented or broken, with the old text' },
          fix: { type: 'string', description: 'The smallest change that would fix it' },
        },
        required: ['where', 'problem', 'fix'],
      },
    },
    appProblems: strings('Where the app does not do what the spec says, or has a bug. Say which you confirmed. Empty if none.'),
  },
  required: ['compared', 'problems', 'appProblems'],
}

const list = items => items.map(item => `- ${typeof item === 'string' ? item : JSON.stringify(item)}`).join('\n') || '- None'

phase('Review')
// Several agents share this checkout, so the packages have to be there before they start.
const start = await agent(
  `If this checkout has no node_modules folder, run \`npm ci\`. Then report on the specs in openspec/specs/. Change nothing else.`,
  { label: 'start', effort: 'low', schema: START }
)
if (!start) return { result: 'NOT STARTED', reason: 'The agent that looks at the checkout failed or was stopped.' }
// The check compares with the last commit, so it would blame this run for earlier edits.
if (start.uncommitted.length) return { result: 'NOT STARTED', reason: `Commit or undo these first: ${start.uncommitted.join(', ')}` }

const names = !args ? start.specs : typeof args === 'string' ? args.split(/[\s,]+/).filter(Boolean) : args
if (!Array.isArray(names) || !names.length) return { result: 'NOT STARTED', reason: 'Pass the name of a spec, or a list of names.' }
const unknown = names.filter(name => !start.specs.includes(name))
if (unknown.length) return { result: 'NOT STARTED', reason: `There is no spec called ${unknown.join(', ')}.` }

// Returns null if the review didn't happen, even on a second try.
async function review(name) {
  for (let tries = 0; tries < 2; tries++) {
    const { result, blocking } = await workflow('review-spec', name)
    if (result === 'PASSED' || result === 'BLOCKED') return blocking
  }
  return null
}

// Each spec goes at its own pace, because its agent changes no other one.
async function tidy(name) {
  const spec = { name, changed: false, summaries: [], cut: [], borders: [], problems: [], appProblems: [] }
  let open = await review(name)
  if (!open) return { ...spec, problems: ['It was not reviewed.'] }

  let answers = []
  for (let round = 1; open.length; round++) {
    if (round > MAX_ROUNDS) {
      spec.problems.push(...open.map(problem => `Still wrong after ${MAX_ROUNDS} rounds: ${JSON.stringify(problem)}`))
      break
    }
    const fix = await agent(
      `Tidy the spec ${name}. You may change only openspec/specs/${name}/spec.md.

The problems to fix:
${list(open)}

What earlier agents decided to leave, and why:
${list(answers)}

The spec as it was before is in Git, at ${start.commit}.`,
      { agentType: 'spec-cleanup-writer', label: `${name} ${round}`, phase: 'Tidy', schema: TIDY }
    )
    if (!fix) {
      spec.problems.push('The agent tidying it failed or was stopped, and may have left it half done.')
      break
    }
    // Every round sees all that's still wrong, so its answers replace the last round's.
    spec.borders = fix.borders
    answers = [...fix.borders, ...fix.leftAlone]
    spec.appProblems.push(...fix.appProblems)
    if (!fix.changed) {
      spec.problems.push(...fix.leftAlone.map(problem => `Left alone: ${problem}`))
      if (!answers.length) spec.problems.push(...open.map(problem => `Not fixed: ${JSON.stringify(problem)}`))
      break
    }
    spec.changed = true
    spec.summaries.push(fix.summary)
    spec.cut.push(...fix.cut)

    const [blocking, comparison] = await parallel([
      () => review(name),
      () => agent(
        `Compare the spec ${name} with how it was at commit ${start.commit}, before an agent tidied it. Other specs may be changing at the same time, so look at them only to find where a promise went.

What was removed on purpose, and why:
${list(spec.cut)}`,
        { agentType: 'spec-cleanup-reviewer', label: `${name} kept its promises`, phase: 'Tidy', schema: COMPARE }
      ),
    ])
    if (!blocking) spec.problems.push('It was not reviewed again after it changed.')
    if (!comparison?.compared.includes(name)) spec.problems.push('Nobody confirmed that it kept its promises.')
    spec.appProblems.push(...(comparison?.appProblems ?? []))
    open = [...(comparison?.problems ?? []), ...(blocking ?? [])]
    // With a check missing, another round could hide that. Whoever started this has to look.
    if (spec.problems.length) {
      spec.problems.push(...open.map(problem => `Not fixed: ${JSON.stringify(problem)}`))
      break
    }
  }
  const outcome = spec.problems.length ? 'unfinished' : spec.changed ? 'tidied' : 'nothing to change'
  log(`${name}: ${outcome}${spec.borders.length ? `, ${spec.borders.length} left for organize-specs` : ''}`)
  return spec
}

const unique = [...new Set(names)]
const specs = (await parallel(unique.map(name => () => tidy(name))))
  .map((spec, i) => spec ?? { name: unique[i], changed: false, borders: [], problems: ['Tidying it failed. Check what it left.'] })

const problems = specs.flatMap(spec => spec.problems.map(problem => `${spec.name}: ${problem}`))
const forOrganizing = specs.flatMap(spec => spec.borders.map(border => `${spec.name}: ${border}`))
const result = problems.length ? 'UNFINISHED' : specs.some(spec => spec.changed) ? 'TIDIED' : 'NOTHING TO CHANGE'
return { result, problems, forOrganizing, specs }
