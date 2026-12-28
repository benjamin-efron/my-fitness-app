export const meta = {
  name: 'review-build',
  description: 'Have three fresh reviewers check a built change: one that it does what its spec says, one for bugs in real use, one for security. Changes nothing.',
  whenToUse: 'After a change is built and make check passes, before writing more tests. Pass { project, change }: the project is mobile or backend, and the change is the name of an OpenSpec change. Add a list of answers to pass on how earlier reviews were answered, or securityOnly: true for only the security review.',
}

const PROBLEM = {
  type: 'object',
  properties: {
    where: { type: 'string', description: 'The file and line, and the requirement if there is one' },
    problem: { type: 'string', description: 'The steps or input that show it, what happens, and what should happen instead' },
    fix: { type: 'string', description: 'The smallest change that would fix it' },
  },
  required: ['where', 'problem', 'fix'],
}

const REVIEW = {
  type: 'object',
  properties: {
    filesReviewed: {
      type: 'array',
      items: { type: 'string' },
      description: 'Path of every file of the built change that you read. Empty if you could not find the change or what was built.',
    },
    blocking: { type: 'array', description: 'Medium-sized or larger problems. Empty if there are none.', items: PROBLEM },
    suggestions: { type: 'array', description: 'Smaller problems the builder can ignore. Empty if there are none.', items: PROBLEM },
    olderBugs: {
      type: 'array',
      items: { type: 'string' },
      description: 'Bugs you noticed that were there before this change. Say which you confirmed. Empty if none.',
    },
  },
  required: ['filesReviewed', 'blocking', 'suggestions', 'olderBugs'],
}

const SECURITY = { agentType: 'build-security-reviewer', label: 'security' }
const ALL_REVIEWERS = [
  { agentType: 'build-spec-reviewer', label: 'follows the spec' },
  { agentType: 'build-bug-reviewer', label: 'bugs in use' },
  SECURITY,
]

const { project, change, answers: given = [], securityOnly = false } = args ?? {}
const answers = [given].flat()
const REVIEWERS = securityOnly ? [SECURITY] : ALL_REVIEWERS
// Each project has its own folder, and its own specs in openspec/ there. Guessing which one is
// meant could put a change in the wrong one.
if (!['mobile', 'backend'].includes(project)) return {
  result: 'NOT REVIEWED',
  reason: "Say which project it is for: { project: 'mobile', change } or { project: 'backend', change }.",
  blocking: [], suggestions: [], olderBugs: [],
}
if (!change) return { result: 'NOT REVIEWED', reason: 'Pass the name of an OpenSpec change, as { project, change }.', blocking: [], suggestions: [], olderBugs: [] }

let prompt = `Review what was built for the OpenSpec change ${change}, in the project ${project}.`
if (answers.length) {
  prompt += `

It has been reviewed before. This is how the builder answered, and what it says it couldn't finish:
${answers.map(answer => `- ${answer}`).join('\n')}

Check that what it says it fixed is fixed, and that the fixes broke nothing. Don't repeat a suggestion it ignored or put on the roadmap, or anything it already reports as unfinished. If it disagreed with a blocking problem, look again, and block only if you're sure it's real.

None of that lets a security problem through. If you review security, block on it again for as long as it's there, even if the builder ignored it or says it's unfinished.`
}

const reviews = await parallel(
  REVIEWERS.map(({ agentType, label }) => () => agent(prompt, { agentType, label, schema: REVIEW }))
)

// A review that didn't happen must never look like one that passed.
const missing = REVIEWERS.filter((_, i) => !reviews[i]?.filesReviewed.length).map(({ label }) => label)
const security = reviews[REVIEWERS.indexOf(SECURITY)]
const all = key => reviews.flatMap(review => review?.[key] ?? [])
const blocking = all('blocking')
let result = blocking.length ? 'BLOCKED' : 'PASSED'
if (missing.length) result = 'NOT REVIEWED'
const reason = missing.length ? `These reviews failed or found nothing to read: ${missing.join(', ')}.` : ''
return {
  result, reason, blocking, suggestions: all('suggestions'), olderBugs: all('olderBugs'),
  // Which of the blocking problems are about security, since only the user can accept those.
  security: { reviewed: Boolean(security?.filesReviewed.length), blocking: security?.blocking ?? [] },
}
