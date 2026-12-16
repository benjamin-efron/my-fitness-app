## MODIFIED Requirements

### Requirement: A week's muscle groups

Each week with workouts SHALL show the muscle group bars, and the details behind them, for the sets logged that week (see `muscle-group-tiers`). Planned sets that weren't done don't count.

#### Scenario: Across workouts

- **WHEN** a week has two workouts with 3 sets of Bench Press (primary chest) in each
- **THEN** chest is at tier 3 with 6 effective sets

#### Scenario: Less than planned

- **WHEN** a workout planned 4 sets of Squat and 1 was logged
- **THEN** the week's details show 1 set of Squat
