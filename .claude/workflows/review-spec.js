export const meta = {
  name: 'review-spec',
  description: 'Have a fresh reviewer check that a spec follows our spec guidelines. Changes nothing.',
  whenToUse: 'After writing or tidying a spec. Pass the name of an OpenSpec change, or of a spec in mobile/openspec/specs/.',
}

const PROBLEM = {
  type: 'object',
  properties: {
    where: { type: 'string', description: 'The spec, and the title of the requirement or scenario' },
    problem: { type: 'string', description: 'Which guideline it breaks, and how' },
    fix: { type: 'string', description: 'The smallest change that would fix it' },
  },
  required: ['where', 'problem', 'fix'],
}

const REVIEW = {
  type: 'object',
  properties: {
    specFiles: {
      type: 'array',
      items: { type: 'string' },
      description: 'Path of every spec file you were asked to review, found by searching before you read any: specs/**/*.md in the folder of a change, or the one file of a spec. Empty if you could not find it.',
    },
    filesReviewed: {
      type: 'array',
      items: { type: 'string' },
      description: 'The paths from specFiles that you read in full, written the same way.',
    },
    skipsSpecs: {
      type: 'boolean',
      description: "Whether you were asked to review a change, it has no spec files, and you read skip_specs: true in the .openspec.yaml in its folder. That's how a change says no spec has to change. False otherwise.",
    },
    blocking: {
      type: 'array',
      description: 'Problems that must be fixed before the spec moves on. Empty if there are none.',
      items: PROBLEM,
    },
    suggestions: {
      type: 'array',
      description: 'Problems the writer can take or leave. Empty if there are none.',
      items: PROBLEM,
    },
  },
  required: ['specFiles', 'filesReviewed', 'skipsSpecs', 'blocking', 'suggestions'],
}

const target = args
  ? `Review this OpenSpec change or spec: ${typeof args === 'string' ? args : JSON.stringify(args)}`
  : 'Review the one change in mobile/openspec/changes/ that is not archived. If there is more than one, review none of them.'

const review = await agent(target, { agentType: 'spec-guidelines-reviewer', label: 'guidelines', schema: REVIEW })

// A review that didn't happen, or missed a file, must never look like one that passed.
const { specFiles = [], filesReviewed = [], skipsSpecs = false, blocking = [], suggestions = [] } = review ?? {}
const notReviewed = specFiles.filter(file => !filesReviewed.includes(file))
let result = blocking.length ? 'BLOCKED' : 'PASSED'
if (specFiles.length === 0 || notReviewed.length) result = 'NOT REVIEWED'
// Only when the change itself says so, since finding no spec could also mean looking in the wrong place.
if (skipsSpecs && specFiles.length === 0 && !blocking.length) result = 'NO SPECS'
return { result, specFiles, notReviewed, blocking, suggestions }
