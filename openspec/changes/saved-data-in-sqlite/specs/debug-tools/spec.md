# Spec Delta

## MODIFIED Requirements

### Requirement: What's saved can be seen for each kind of data

The debug tools SHALL say what's saved for each of these: the unfinished workout, workout history, calibration, the program, and My Gym. Saved data the app can't read still shows as saved and can be cleared, and a kind with nothing saved can't be. That includes data an older version of the app saved in a form this version doesn't read, which never stops the app from opening. Clearing it is how the app starts saving that kind again, since older saved data isn't converted.

#### Scenario: Calibration shows how many exercises are calibrated

- **WHEN** two exercises are calibrated and nothing else is saved
- **THEN** calibration shows 2 exercises, and the rest show nothing saved and can't be cleared

#### Scenario: Data the app can't read can still be cleared

- **WHEN** the saved program is damaged
- **THEN** the program shows as saved but unreadable, and clearing it works

#### Scenario: A program saved by an older version can be cleared and replaced

- **WHEN** an older version of the app saved a program in a form this version can't read, and the user opens the app
- **THEN** the app opens, the debug tools show the program as saved but unreadable, and once it's cleared the user can build and save a new program
