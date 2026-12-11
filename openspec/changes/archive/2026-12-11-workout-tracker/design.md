## Context

The roadmap marks Workout Tracker "Delegate" and expects the first version to change. It asks to pick one of the program's days, see which exercises are done and which are left, log sets and reps with buttons offering the planned value and a few either side, fill in weight from the program with typing possible but rarely needed, make doing more, less or part of the plan easy, keep an unfinished workout across closing the app, keep saved workouts unchanged by later program edits, and add "Start workout" to the home screen.

## Goals / Non-Goals

**Goals:** log a whole workout from a phone with taps; never lose an unfinished workout; keep a record that stays true to what happened.

**Non-Goals:** a history view (the next roadmap item reads what this saves); a rest timer; adding, removing or reordering exercises during a workout; editing a logged set other than taking back the last one; changing the program from what was logged (on the roadmap's Later list).

## Decisions

### One screen, three states

Everything happens at `/workout`: choosing a day, the workout itself, and the "Workout saved" summary. Going from a day to its workout is a state change, not a push, so Back from a workout always goes home and the navigation stack never holds a stale picker. Opening `/workout` with an unfinished workout skips the picker and goes straight back to it, which is also how a workout is resumed. The screen reloads when it comes back into view, so returning from "Plan days" or "Program Builder" shows the new program.

### A program that isn't split into days

The roadmap says to pick one of the program's days, and an unsplit program has none. Inventing one (say, every exercise at its weekly sets) would make a workout of the whole week, which is rarely what anyone does and would then be saved as if it were the plan. So the screen says the program isn't split and offers "Plan days", which opens the Day Plan; coming back shows the days. With no program, or none of its exercises in the exercise database, it offers "Program Builder" instead. A day with nothing on it is shown but can't be started, so day numbers still match the Day Plan.

### The plan is copied when a workout starts

Starting a day copies, for each of its exercises in the day's order, the exercise's name, the day's sets, and the weekly target's reps and weight. The workout only ever reads that copy. That makes both the roadmap's rules hold by construction: an unfinished workout resumes with the plan it started with, and a finished one never changes when the program does. The name is copied too, because the exercise database could rename or drop an exercise in a later version. Exercises missing from the database are left out, as the program overview does.

### Logging a set is one tap on its reps

Each open exercise shows five rep buttons: the planned reps and two either side (8 to 12 for a plan of 10), never below 1, centred on 10 when the program has no reps. Tapping one logs a set at that many reps and the current weight. Going under or over on reps is the same single tap as hitting the plan.

The roadmap also asks for buttons around the planned number of sets. Here the number of sets is the number of taps: the screen shows "2 of 4 sets", logging a fifth set is the same tap as the fourth, and stopping at three is simply not tapping again. A separate "how many sets" chooser would duplicate that count, and would make every set share one rep count, when hard sets usually lose a rep or two as the exercise goes on. If the owner wants a "log all sets as planned" shortcut later, it fits beside the rep buttons.

"Other" opens a number field for reps outside the five buttons, and "Undo last set" takes back a mis-tap, the only correction this version offers. Nothing advances automatically when an exercise reaches its planned sets, because going over is normal and an automatic jump would hide the exercise just finished.

### Weight

Weight starts at the program's weight for that exercise and is shown above the rep buttons ("135 lbs", or "No weight" when the program has none, as for a pull-up). − and + step it by 5 lbs, the smallest common plate pair, never below 0; + from "No weight" gives 5. "Type" opens a decimal field when asked, so the keyboard never appears otherwise; a blank field means no weight, and a comma is read as a decimal point for locales whose keypad has one. A typed value that isn't a number, or is below 0, changes nothing. Each logged set keeps the weight it was done at, and a change applies only to later sets, so a drop set reads correctly.

### What's on screen

A line at the top reads "Day 1 · 7 of 12 sets · 1 of 3 exercises done". Below it every exercise of the day has a row with its name and "2 of 4 sets", or "Done · 4 of 4 sets" once it reaches the plan, so done and left are visible at a glance. Only one exercise is open at a time, to keep the screen short; it opens on the first exercise that isn't done, and tapping a row opens it or closes it. The open exercise shows its plan, its logged sets, the weight and the rep buttons.

### Saved on every tap

The unfinished workout is saved under `currentWorkout` when it starts and after every change, so closing the app at any moment loses nothing. All reads and writes of the two workout keys go through one queue in `workoutStorage.ts`, so a save can't land after the discard or finish that followed it, and a read sees every earlier write.

### Finishing and discarding

"Finish workout" asks inline, "Save this workout? 7 of 12 planned sets logged.", with "Keep going" and "Save workout". Saving appends the workout, with the time it finished, to the list under `workouts`, clears `currentWorkout`, and shows "Workout saved" with each exercise's sets and a Done button that goes home. With no sets logged there's nothing worth keeping, so the question offers "Discard workout" instead of saving. "Discard workout" asks first too, then clears `currentWorkout` and returns to the day picker, which is the way to undo starting the wrong day. Asking happens on the page rather than in an alert, because finishing can't be undone and it keeps the choice in view; it also lets the screenshots show it, since alerts don't appear in a browser.

### Old or broken saved data

`currentWorkout` that isn't valid JSON or doesn't have the expected shape reads as no workout, so the picker shows and the next start overwrites it. In the `workouts` list, entries that don't fit are dropped and the rest kept; a list that isn't a list reads as empty. The program is read with any error treated as no program. Nothing here can crash the screen.

### Home screen

"Start workout" goes first on the home screen, since it will be the most used. It's a plain link like the others; showing "Resume workout" or the next day would mean reading storage on the home screen, and "home shows what's next" is already on the roadmap's Later list.

## Risks / Trade-offs

- The rep buttons and the weight stepper are the main design guesses; the owner expects to change how it looks.
- 5 lb steps don't suit machines with 2.5 lb plates; typing covers those.
- The keyboard for typed values sits over the bottom of the page on iOS; the page adds the keyboard's height to its scroll area as the program editor does, which a browser screenshot can't show.
- The `workouts` list grows without limit. A few hundred workouts is still a small JSON blob.
