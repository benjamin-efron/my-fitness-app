# Tasks

## 1. One list of sets

- [x] 1.1 Keep an unfinished exercise's sets as one list, each marked done or not, with completing, correcting, taking back, adding and carrying weight forward working on it. Verify with tests in `src/data/workout.test.ts` for each scenario about sets in the spec
- [x] 1.2 Save and read the new format, and read an unfinished workout in an older one as none. Verify with tests for both, and that finished workouts still read and save as before
- [x] 1.3 Work out which exercise comes next. Verify with tests for skipped exercises coming back round, an added set being waited for, and every exercise being done

## 2. The logging page

- [x] 2.1 Move logging out of the route into its own component, and give each of the three views its title. Verify that the existing screen tests still pass where the behavior hasn't changed
- [x] 2.2 Show controls for one set at a time, with the rest as rows, and open a weight for typing by tapping it. Verify with tests for which set has the controls, choosing another, and every current rule about typed values
- [x] 2.3 Tap a logged set to correct it or mark it as not done. Verify with tests that only that set changes
- [x] 2.4 Open the next exercise after the last set and scroll to it, and ignore a second tap right after one that moves the buttons. Verify with tests for both, including after an exercise's last set
- [x] 2.5 Make Finish stand out once every exercise is done, and save straight away, with Discard as a small link. Verify with tests that finishing early saves, finishing with nothing logged doesn't, and discarding asks first
- [x] 2.6 Update the sample data and the workout steps in `e2e/`, with a picture of correcting a set, and run `make screenshots`. Verify by looking at each workout picture

## 3. Maps

- [x] 3.1 Give Workout its own map, `design/workout.d2`, and make it one box on `design/map.d2`. Mention it where `CLAUDE.md` and the development skill mention `program.d2`. Verify with `make d2-render` that both are easy to read
- [x] 3.2 Once the code is written, compare the app with every map. Either update the maps or confirm they still match, and say which in the PR

## 4. Checking it together

- [x] 4.1 Run `make check`, and go through the prototype's five tasks in the real app with `make prototype workout`
- [x] 4.2 Have a new subagent review the diff without the reasoning, and fix what's real
- [ ] 4.3 The user tries it on an iPhone
- [ ] 4.4 After archiving, put the requirements in `workout-tracker` in the order the user meets them, since new ones land at the end. Verify that only the order changed
