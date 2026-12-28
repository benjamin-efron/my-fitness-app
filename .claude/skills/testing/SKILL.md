---
name: testing
description: Testing conventions for this repo, with a section for each project. Use when writing or changing a test.
---

# Testing

- See a new test fail before writing the code that makes it pass.
- Put a test beside the file it covers: `src/user.ts` and `src/user.test.ts`.
- Look in the project's `src/testing/` before writing a helper, and move one there once a second file needs it.
- No snapshot tests.

Then follow only the section for the project you're in.

## The app, in `mobile/`

- Tests use Jest. For one file, run `npx jest <file>`.
- `render`, `fireEvent` and `act` from React Native Testing Library are asynchronous here. `await` every call, or a test can pass before the thing it checks has happened.
- Find things the way a user would, by text, role or label. Use `testID` only when nothing else works.

## The backend, in `backend/`

- Tests use Vitest. For one file, run `npx vitest run <file>`. Import `test` and `expect` from `vitest`.
- Test a route by sending it a request with `app.request('/health')`, which needs no server. Check what the sender gets back, and what was saved, rather than which functions ran.
- For each route, test the requests it should refuse as well as the ones it should answer.
- Only start the real server, as `src/index.test.ts` does, for what depends on it, such as settings and shutting down.
