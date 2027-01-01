# Backlog

What the user wants to change about how the whole repo works, such as its workflows, agents and skills. What they want from the app or the backend goes in that project's own roadmap, `mobile/openspec/roadmap.md` or `backend/openspec/roadmap.md`.

Items look like the ones in the roadmaps. Don't start one unless the user asks.

### More concise code from `build`

See if the `build` workflow can write more concise code. The first step is probably to have its code review look for this too.

**Reasoning:** It built signing in for the app (#120) with about 900 lines of sign-in logic, much of it for rare failures, such as a lost connection.

**Log:**
- Noticed: none of the three reviewers in `review-build` looks for this today. They check the code against its spec, for bugs and for security.
