export const meta = {
  name: 'plan-tests',
  description: "Have a fresh agent add the test cases that matter and are missing from an OpenSpec change's task list. Changes only tasks.md.",
  whenToUse: 'After the spec of a change passes review-spec, before building it. Pass { project, change }: the project is mobile or backend, and the change is the name of an OpenSpec change.',
}

const RESULT = {
  type: 'object',
  properties: {
    added: {
      type: 'array',
      items: { type: 'string' },
      description: 'Each test case you added, with the task you added it to. Empty if you added none.',
    },
    notes: {
      type: 'array',
      items: { type: 'string' },
      description: "Cases the spec and design.md don't settle, and anything else the builder should know. Empty if there is nothing.",
    },
    valid: { type: 'boolean', description: 'Whether npx openspec validate --strict passed after your changes' },
  },
  required: ['added', 'notes', 'valid'],
}

const { project, change } = args ?? {}
// Each project has its own folder, and its own specs in openspec/ there. Guessing which one is
// meant could put a change in the wrong one.
if (!['mobile', 'backend'].includes(project)) return {
  result: 'NOT DONE',
  reason: "Say which project it is for: { project: 'mobile', change } or { project: 'backend', change }.",
  added: [], notes: [],
}

const target = change
  ? `Add the missing test cases to the task list of this OpenSpec change, in the project ${project}: ${change}`
  : `Add the missing test cases to the task list of the one change in ${project}/openspec/changes/ that is not archived. If there is more than one, change none of them.`

const plan = await agent(target, { agentType: 'test-planner', label: 'tests', schema: RESULT })

// Adding no tests is a fine result. Not knowing whether tasks.md is still valid is not.
if (!plan) return { result: 'NOT DONE', reason: 'The agent failed or was stopped.', added: [], notes: [] }
if (!plan.valid) return { result: 'NOT DONE', reason: 'tasks.md does not pass validation.', added: plan.added, notes: plan.notes }
return { result: plan.added.length ? 'ADDED' : 'NOTHING TO ADD', added: plan.added, notes: plan.notes }
