export const meta = {
  name: 'tidy-specs',
  description: 'Bring how specs are written back in line with our spec guidelines, one spec at a time, without changing what they promise. Fixes only what review-spec blocks on, so changing nothing is common. Leaves the work uncommitted.',
  whenToUse: 'When the guidelines about writing specs have changed, or after organize-specs. Pass { project, specs }: the project is mobile or backend, and specs is the name of one of its specs, or a list of names. Without specs it covers them all. For promises that are missing or in the wrong spec, use organize-specs.',
  phases: [
    { title: 'Review', detail: 'review-spec checks each spec. Ones with nothing blocking are done' },
    { title: 'Tidy', detail: 'One agent per spec fixes what blocked, and is checked again, for up to three rounds. Problems that involve another spec are reported, not fixed' },
  ],
}

const MAX_ROUNDS = 3

const strings = description => ({ type: 'array', items: { type: 'string' }, description })

// Only bare names, because they're compared with each other below.
const specNames = description => ({ type: 'array', items: { type: 'string', pattern: '^[a-z0-9-]+$' }, description })

const START = {
  type: 'object',
  properties: {
    commit: { type: 'string', description: 'What git rev-parse HEAD prints' },
    uncommitted: strings('Each file in the openspec/specs/ of the project that git status --porcelain lists. Empty if there are none.'),
    specs: specNames('The name of every folder in the openspec/specs/ of the project'),
  },
  required: ['commit', 'uncommitted', 'specs'],
}

const answers = (description, field, about) => ({
  type: 'array',
  description,
  items: {
    type: 'object',
    properties: {
      number: { type: 'integer', description: 'The number of the problem' },
      [field]: { type: 'string', description: about },
    },
    required: ['number', field],
  },
})

const TIDY = {
  type: 'object',
  properties: {
    changed: { type: 'boolean', description: 'Whether you changed the spec' },
    summary: { type: 'string', description: 'What you changed, in a sentence or two. Empty if nothing.' },
    cut: strings('Each promise you removed, and the reason. Empty if none.'),
    borders: answers('Each problem you left because it involves another spec. Empty if none.', 'what', 'Which specs, and what is wrong'),
    leftAlone: answers('Each other problem you did not fix. Empty if none.', 'why', 'Why you left it'),
    appProblems: strings('Where the code does not do what the spec says, or has a bug. Say which you confirmed. Empty if none.'),
  },
  required: ['changed', 'summary', 'cut', 'borders', 'leftAlone', 'appProblems'],
}

const COMPARE = {
  type: 'object',
  properties: {
    compared: specNames('The name of every spec whose requirements and scenarios you each traced to where they are now'),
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
    appProblems: strings('Where the code does not do what the spec says, or has a bug. Say which you confirmed. Empty if none.'),
  },
  required: ['compared', 'problems', 'appProblems'],
}

const numbered = items => items.map((item, i) => `${i + 1}. ${JSON.stringify(item)}`).join('\n')
const list = items => items.map(item => `- ${typeof item === 'string' ? item : JSON.stringify(item)}`).join('\n') || '- None'

const { project, specs: asked } = args ?? {}
// Each project has its own folder, and its own specs in openspec/ there. Guessing which one is
// meant could put a change in the wrong one.
if (!['mobile', 'backend'].includes(project)) return {
  result: 'NOT STARTED',
  reason: "Say which project it is for: { project: 'mobile', specs } or { project: 'backend', specs }.",
}

phase('Review')
// Several agents share this checkout, so the packages have to be there before they start.
const start = await agent(
  `If this checkout has no node_modules folder, run \`npm ci\`. Then report on the specs in ${project}/openspec/specs/. Change nothing else.`,
  { label: 'start', effort: 'low', schema: START }
)
if (!start) return { result: 'NOT STARTED', reason: 'The agent that looks at the checkout failed or was stopped.' }
// The check compares with the last commit, so it would blame this run for earlier edits.
if (start.uncommitted.length) return { result: 'NOT STARTED', reason: `Commit or undo these first: ${start.uncommitted.join(', ')}` }

const names = !asked ? start.specs : typeof asked === 'string' ? asked.split(/[\s,]+/).filter(Boolean) : asked
if (!Array.isArray(names) || !names.length) return { result: 'NOT STARTED', reason: 'Pass the name of a spec, or a list of names.' }
const unknown = names.filter(name => !start.specs.includes(name))
if (unknown.length) return { result: 'NOT STARTED', reason: `There is no spec called ${unknown.join(', ')}.` }

// Returns null if the review didn't happen, even on a second try.
async function review(name) {
  for (let tries = 0; tries < 2; tries++) {
    const { result, blocking } = await workflow('review-spec', { project, name })
    if (result === 'PASSED' || result === 'BLOCKED') return blocking
  }
  return null
}

// Each spec goes at its own pace, because its agent changes no other one.
async function tidy(name) {
  const spec = { name, changed: false, summaries: [], cut: [], borders: [], problems: [], appProblems: [] }
  let open = await review(name)
  if (!open) return { ...spec, problems: ['It was not reviewed.'] }

  let left = []
  for (let round = 1; open.length; round++) {
    if (round > MAX_ROUNDS) {
      spec.problems.push(...open.map(problem => `Still wrong after ${MAX_ROUNDS} rounds: ${JSON.stringify(problem)}`))
      break
    }
    const fix = await agent(
      `Tidy the spec ${name} of the project ${project}. You may change only ${project}/openspec/specs/${name}/spec.md.

The problems to fix:
${numbered(open)}

What earlier agents decided to leave, and why:
${list(left)}

The spec as it was before is in Git, at ${start.commit}.`,
      { agentType: 'spec-cleanup-writer', label: `${name} ${round}`, phase: 'Tidy', schema: TIDY }
    )
    if (!fix) {
      spec.problems.push('The agent tidying it failed or was stopped, and may have left it half done.')
      break
    }
    // The next reviewer may not bring these up again, so they're kept from every round.
    const borders = fix.borders.filter(({ number }) => open[number - 1])
    spec.borders.push(...borders.map(({ what }) => what).filter(what => !spec.borders.includes(what)))
    left = [...left, ...borders.map(({ what }) => what), ...fix.leftAlone.map(({ why }) => why)]
    spec.appProblems.push(...fix.appProblems)
    if (!fix.changed) {
      const reasons = new Map(fix.leftAlone.map(({ number, why }) => [number, why]))
      const onBorder = new Set(borders.map(({ number }) => number))
      open.forEach((problem, i) => {
        // This cleanup caused what the comparison found, so it can't be left for another one.
        if (onBorder.has(i + 1) && !problem.causedByTidying) return
        const why = reasons.get(i + 1)
        spec.problems.push(`${why ? `Left alone because ${why}` : 'Not fixed'}: ${JSON.stringify(problem)}`)
      })
      break
    }
    spec.changed = true
    spec.summaries.push(fix.summary)
    spec.cut.push(...fix.cut)

    const [blocking, comparison] = await parallel([
      () => review(name),
      () => agent(
        `Compare the spec ${name} of the project ${project} with how it was at commit ${start.commit}, before an agent tidied it. Other specs may be changing at the same time, so look at them only to find where a promise went.

What was removed on purpose, and why:
${list(spec.cut)}`,
        { agentType: 'spec-cleanup-reviewer', label: `${name} kept its promises`, phase: 'Tidy', schema: COMPARE }
      ),
    ])
    if (!blocking) spec.problems.push('It was not reviewed again after it changed.')
    if (!comparison?.compared.includes(name)) spec.problems.push('Nobody confirmed that it kept its promises.')
    spec.appProblems.push(...(comparison?.appProblems ?? []))
    open = [...(comparison?.problems ?? []).map(problem => ({ causedByTidying: true, ...problem })), ...(blocking ?? [])]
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
