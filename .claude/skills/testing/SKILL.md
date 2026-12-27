---
name: testing
description: Testing conventions for this app. Use when writing or changing a test.
---

# Testing

- See a new test fail before writing the code that makes it pass.
- `render`, `fireEvent` and `act` from React Native Testing Library are asynchronous here. `await` every call, or a test can pass before the thing it checks has happened.
- Find things the way a user would, by text, role or label. Use `testID` only when nothing else works.
- No snapshot tests.
- Put a test beside the file it covers: `mobile/src/app/index.tsx` and `mobile/src/app/index.test.tsx`.
- Look in `mobile/src/testing/` before writing a helper, and move one there once a second file needs it.
