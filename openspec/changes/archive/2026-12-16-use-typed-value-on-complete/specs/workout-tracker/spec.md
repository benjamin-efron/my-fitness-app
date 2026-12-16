## ADDED Requirements

### Requirement: Typed values aren't dropped

A typed value SHALL be used, as if the user had set it first, when they make any other change to the exercise while it is still typed: completing, taking back or adding a set, changing a weight or reps, or typing another value. A typed value that isn't valid SHALL stop that change and tell the user what to type, as setting it does. A field the user hasn't changed, or an empty reps field, counts as nothing typed.

#### Scenario: Completing without setting a typed weight

- **WHEN** a set is at 135 lbs, and the user types 145 and completes it without setting it
- **THEN** the set is logged at 145 lbs, and the later sets are at 145 lbs

#### Scenario: Completing with a typed value that isn't valid

- **WHEN** the user types a weight that isn't a number and completes the set
- **THEN** nothing is logged, the typed text stays, and the user is told what to type
