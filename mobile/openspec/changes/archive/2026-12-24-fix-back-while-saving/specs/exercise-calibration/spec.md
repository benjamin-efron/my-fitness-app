## ADDED Requirements

### Requirement: Leaving while a calibration is being saved doesn't stop the save or move the user

The user SHALL be able to leave a calibration while it's still being saved. Leaving doesn't stop the save, and when the save is done, the user stays where they went.

#### Scenario: Going back early still saves, and goes back only once

- **WHEN** the user saves Bench Press at 15 reps and 95 lbs, and goes back to the chest exercises before the save is done
- **THEN** Bench Press is calibrated at 15 reps and 95 lbs, and the user is still at the chest exercises
