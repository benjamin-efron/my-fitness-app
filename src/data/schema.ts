/**
 * Every table the app saves to. They're created each time the database is
 * opened, and `IF NOT EXISTS` leaves one from an older version as it was, so
 * changing a table here does nothing for anyone who already has it. There are
 * no migrations: the user has to clear everything in the debug tools, so the
 * pull request has to tell them to.
 *
 * All SQL has to work on Postgres too, since the data may move there. A
 * `position` counts from 0 and keeps a list in order. `day_number` counts from
 * 1, as in "Day 1".
 */
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS gym (
  id INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gym_equipment (
  equipment TEXT NOT NULL PRIMARY KEY,
  position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS calibration (
  exercise_id TEXT NOT NULL PRIMARY KEY,
  reps_completed INTEGER NOT NULL,
  weight_used DOUBLE PRECISION,
  time_kind TEXT NOT NULL,
  time_seconds DOUBLE PRECISION,
  time_bucket TEXT,
  effort INTEGER NOT NULL,
  notes TEXT NOT NULL,
  calibrated_at TEXT NOT NULL,
  CHECK (
    (time_kind = 'precise' AND time_seconds IS NOT NULL AND time_bucket IS NULL)
    OR (time_kind = 'approximate' AND time_seconds IS NULL AND time_bucket IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS program (
  id INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS program_exercise (
  exercise_id TEXT NOT NULL PRIMARY KEY,
  position INTEGER NOT NULL,
  weekly_sets INTEGER NOT NULL,
  reps INTEGER,
  weight DOUBLE PRECISION,
  rest_seconds INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS program_day (
  day_number INTEGER NOT NULL PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS program_day_exercise (
  day_number INTEGER NOT NULL REFERENCES program_day (day_number),
  exercise_id TEXT NOT NULL REFERENCES program_exercise (exercise_id),
  position INTEGER NOT NULL,
  sets INTEGER NOT NULL,
  PRIMARY KEY (day_number, exercise_id)
);

CREATE TABLE IF NOT EXISTS program_warmup (
  exercise_id TEXT NOT NULL PRIMARY KEY,
  position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS workout (
  id INTEGER NOT NULL PRIMARY KEY,
  day_number INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS workout_exercise (
  workout_id INTEGER NOT NULL REFERENCES workout (id),
  position INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  name TEXT NOT NULL,
  planned_sets INTEGER NOT NULL,
  planned_reps INTEGER,
  planned_weight DOUBLE PRECISION,
  PRIMARY KEY (workout_id, position)
);

CREATE TABLE IF NOT EXISTS workout_set (
  workout_id INTEGER NOT NULL,
  exercise_position INTEGER NOT NULL,
  position INTEGER NOT NULL,
  reps INTEGER,
  weight DOUBLE PRECISION,
  done INTEGER NOT NULL CHECK (done IN (0, 1)),
  PRIMARY KEY (workout_id, exercise_position, position),
  FOREIGN KEY (workout_id, exercise_position) REFERENCES workout_exercise (workout_id, position)
);
`;
