export const meta = {
  name: 'push-back',
  description: 'Send problems with a built change back to an agent, which fixes them or says why not, then check its spec again. Leaves the work uncommitted.',
  whenToUse: "When you or a reviewer find something wrong with what build left, before archiving the change. Pass { change, problems }: the name of the OpenSpec change, and a list with everything the agent needs to know about each problem. Run it again for another round.",
  phases: [
    { title: 'Fix', detail: 'One agent fixes the problems wherever they started, and runs make check' },
    { title: 'Review', detail: 'review-spec checks the spec again, in case the fix changed it' },
  ],
}

const strings = description => ({ type: 'array', items: { type: 'string' }, description })

const FIX = {
  type: 'object',
  properties: {
    fixed: strings('Each problem you fixed, what you changed, and how you know it works'),
    notFixed: strings("Each problem you didn't fix, and why, such as why you think it isn't a problem. Empty if you fixed them all."),
    checkPassed: { type: 'boolean', description: 'Whether make check passed on the final code. False if you did not run it.' },
    notes: strings('Anything whoever sent this back should know, including bugs that are not part of this change. Empty if there is nothing.'),
    needsUser: { type: 'string', description: 'What you need from the user, and why you had to stop. Empty if you did not have to stop.' },
  },
  required: ['fixed', 'notFixed', 'checkPassed', 'notes', 'needsUser'],
}

const { change, problems } = args ?? {}
if (!change || !Array.isArray(problems) || !problems.length) {
  return { result: 'NOT STARTED', reason: 'Pass { change, problems }, with at least one problem.' }
}

phase('Fix')
const fix = await agent(
  `The OpenSpec change ${change} is already built, and its work is uncommitted in this checkout. Whoever checked it found problems. Fix these, and nothing else:

${problems.map((problem, index) => `${index + 1}. ${problem}`).join('\n')}

- Fix each one where it started. If the plan or the spec is what's wrong, correct that too, so they still match the app.
- When a problem is a bug, write a test that fails because of it before you fix it.
- If you think something isn't a problem, or fixing it would make things worse, leave it and say why.`,
  { agentType: 'builder', label: 'fix', schema: FIX }
)
if (!fix) return { result: 'NOT DONE', reason: 'The fixing agent failed or was stopped. Check what it left.' }
if (fix.needsUser) return { result: 'NEEDS USER', reason: fix.needsUser, fix }
if (!fix.checkPassed) return { result: 'NOT DONE', reason: 'make check does not pass.', fix }

// Always, rather than asking the agent whether it changed the spec. It's quick.
phase('Review')
const review = await workflow('review-spec', change)
if (!['PASSED', 'NO SPECS'].includes(review.result)) {
  return { result: 'NOT DONE', reason: `The spec review came back ${review.result}.`, fix, review }
}

// A problem the agent disputes is for whoever sent it back to settle, not another agent.
return fix.notFixed.length
  ? { result: 'DISPUTED', reason: 'The agent left some problems as they were. Read why.', fix, review }
  : { result: 'FIXED', reason: '', fix, review }
