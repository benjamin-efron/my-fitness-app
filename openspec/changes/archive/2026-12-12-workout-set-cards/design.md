## Context

The workout tracker logged a set the instant a rep button was tapped, and kept a single "weight for the next set" per exercise. The user asked for one card per set with a Complete button that turns the card green, so finished sets are clear at a glance and a set isn't logged by accident.

## Decisions

**Set cards are stored, not derived.** Each exercise of the unfinished workout holds `cards`, the sets still to be done, each with its own reps and weight. Storing them is what lets reps and weight on each card be changed freely and survive closing the app mid-set. Logged sets stay in `sets` with the same shape as before, so History, the week view and the saved summary didn't need to change.

**Finished workouts drop the cards.** A finished workout keeps only what was done. The old per-exercise `weight` field is gone from both, since each card now has its own weight.

**All remaining cards are shown at once.** The roadmap asks for a copy of the card per set. Showing every remaining card means any of them can be adjusted ahead of time, at the cost of a longer screen. The styling and ergonomics pass the user plans to do at a computer is the right time to revisit how much each card shows.

**A weight change carries forward.** Changing a card's weight also changes every card after it, but not earlier cards or logged sets. Moving up in weight usually applies to the rest of the exercise, and without this each card would need the same taps. Reps don't carry forward, because a drop in reps is usually just that set.

**Cards can be completed in any order, and done cards are numbered in the order completed.** Card numbers count on from the logged sets, so after two logged sets the first card is "Set 3". Completing a card appends its set to the logged sets and removes it from the cards, which keeps the numbers in step without storing them.

**Undo returns a set to the front of the cards.** Any done card can be taken back, which replaces "Undo last set". The set comes back as the first card with its reps and weight, ready to adjust and complete again. Putting it first keeps the next card to do at the top.

**Add set copies the last card.** It copies the last card's reps and weight, or the last logged set's when no cards are left, or the plan's. That's the likeliest next set when going past the plan.

**Unpicked reps.** A card whose plan has no reps starts with no reps picked, and Complete is disabled until one is. Guessing 10 would log a number the user never chose for exercises like pull-ups where the plan deliberately leaves reps open. The rep buttons are still centred on 10.

**Old unfinished saves are rebuilt, not dropped.** An unfinished workout saved before this change has no `cards`. Rather than starting fresh and losing logged sets, it gets one card per planned set not yet logged, at the planned reps and the exercise's saved weight. A `cards` field that's present but malformed still reads as no workout, like any other broken save.

**Typing state lives in the open exercise.** Only one field is open at a time, for one card, and any Complete, Undo or Add set closes it, since the card it was for may have moved.
