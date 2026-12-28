export const meta = {
  name: 'write-tests',
  description: 'Have a fresh agent write the tests that matter and are missing from a built change, then fix the code once if they find bugs. Leaves the work uncommitted.',
  whenToUse: "After a change is built and make check passes. Pass { project, change }: the project is mobile or backend, and the change is the name of an OpenSpec change. Add notes to pass on what earlier agents noticed.",
  phases: [
    { title: 'Write', detail: 'One agent writes the missing tests, and never changes the code they test' },
    { title: 'Fix', detail: 'If any new test shows a bug, one agent fixes the code, once' },
  ],
}

const strings = description => ({ type: 'array', items: { type: 'string' }, description })

const WRITE = {
  type: 'object',
  properties: {
    added: strings('Each test you added, and the file it is in. Empty if you added none.'),
    failing: {
      type: 'array',
      description: 'Each new test you left failing because the code breaks the spec. Empty if there are none.',
      items: {
        type: 'object',
        properties: {
          test: { type: 'string', description: 'The file and the name of the test' },
          why: { type: 'string', description: 'What the spec says, and what the code does instead' },
        },
        required: ['test', 'why'],
      },
    },
    checkPassed: { type: 'boolean', description: 'Whether make check passes, apart from the failing tests you listed. False if you did not run it.' },
    notes: strings("Cases the spec doesn't settle, and anything else whoever picks this up should know. Empty if there is nothing."),
  },
  required: ['added', 'failing', 'checkPassed', 'notes'],
}

const FIX = {
  type: 'object',
  properties: {
    fixed: strings('Each failing test that now passes, and what was wrong in the code'),
    notFixed: strings('Each failing test that still fails, and why. Empty if every one passes.'),
    checkPassed: { type: 'boolean', description: 'Whether make check passed on the final code. False if you did not run it.' },
    notes: strings('Anything whoever picks this up should know. Empty if there is nothing.'),
  },
  required: ['fixed', 'notFixed', 'checkPassed', 'notes'],
}

const list = items => items.map(item => `- ${typeof item === 'string' ? item : JSON.stringify(item)}`).join('\n') || '- None'

const { project, change, notes: earlier = [] } = args ?? {}
// Each project has its own folder, and its own specs in openspec/ there. Guessing which one is
// meant could put a change in the wrong one.
if (!['mobile', 'backend'].includes(project)) return {
  result: 'NOT DONE',
  reason: "Say which project it is for: { project: 'mobile', change } or { project: 'backend', change }.",
}
if (!change) return { result: 'NOT DONE', reason: 'Pass the name of an OpenSpec change, as { project, change }.' }

phase('Write')
const write = await agent(
  `Write the tests that matter and are missing for the OpenSpec change ${change}, in the project ${project}. It has been built.

Notes from the agents before you:
${list(earlier)}`,
  { agentType: 'test-writer', label: 'write tests', schema: WRITE }
)
if (!write) return { result: 'NOT DONE', reason: 'The test-writing agent failed or was stopped. Check what it left.' }
const { added, failing, notes } = write

// Nothing is known to fail, so there's nothing to fix. make check still has to pass.
if (!failing.length) {
  if (!write.checkPassed) return { result: 'NOT DONE', reason: 'make check does not pass, and the agent named no failing test.', added, failing, notes }
  return { result: added.length ? 'ADDED' : 'NOTHING TO ADD', added, failing, notes }
}

// One fix, never a loop: whatever still fails goes back to whoever started this.
phase('Fix')
const fix = await agent(
  `New tests for the OpenSpec change ${change}, in the project ${project}, fail because the code breaks its spec. Fix the code.

Failing tests:
${list(failing.map(({ test, why }) => `${test}: ${why}`))}

Notes from the agents before you:
${list([...earlier, ...notes])}`,
  { agentType: 'test-fixer', label: 'fix', phase: 'Fix', schema: FIX }
)
if (!fix) return { result: 'STILL FAILING', reason: 'The fixing agent failed or was stopped.', added, failing, notes }
const fixed = fix.checkPassed && !fix.notFixed.length
const reason = fixed ? '' : fix.checkPassed ? 'Some tests still fail.' : 'make check does not pass.'
return { result: fixed ? 'FIXED' : 'STILL FAILING', reason, added, failing, notes: [...notes, ...fix.notes], fix }
