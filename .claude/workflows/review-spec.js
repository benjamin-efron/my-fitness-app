export const meta = {
  name: 'review-spec',
  description: 'Have a fresh reviewer check that a spec follows our spec-writing guidelines. Changes nothing.',
  whenToUse: 'After writing or tidying a spec. Pass the name of an OpenSpec change, or of a spec in openspec/specs/.',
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
    problems: {
      type: 'array',
      description: 'Empty if the spec is fine.',
      items: {
        type: 'object',
        properties: {
          where: { type: 'string', description: 'The spec, and the title of the requirement or scenario' },
          problem: { type: 'string', description: 'Which guideline it breaks, and how' },
          suggestion: { type: 'string', description: 'The smallest change that would fix it' },
        },
        required: ['where', 'problem', 'suggestion'],
      },
    },
  },
  required: ['specFiles', 'filesReviewed', 'problems'],
}

const target = args
  ? `Review this OpenSpec change or spec: ${typeof args === 'string' ? args : JSON.stringify(args)}`
  : 'Review the one change in openspec/changes/ that is not archived. If there is more than one, review none of them.'

const review = await agent(target, { agentType: 'spec-guidelines-reviewer', label: 'guidelines', schema: REVIEW })

// A review that didn't happen, or missed a file, must never look like a clean one.
const problems = review?.problems ?? []
const specFiles = review?.specFiles ?? []
const notReviewed = specFiles.filter(file => !review.filesReviewed.includes(file))
if (specFiles.length === 0 || notReviewed.length) {
  return { result: 'NOT REVIEWED', notReviewed, problems }
}
return { result: problems.length ? 'PROBLEMS FOUND' : 'CLEAN', filesReviewed: specFiles, problems }
