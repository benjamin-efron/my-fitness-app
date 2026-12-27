## Context

The roadmap asks for warmups on their own selection page, like the exercise picker, with the editor showing only the chosen ones and nothing unsaved lost on the way.

## Decisions

### A fifth editor view, not a new route

The editor already swaps views (pool, picker, add form, edit form) inside one screen, and all unsaved state lives in that screen. A warmup view there keeps the unsaved pool by construction. A separate route would have to pass the selection back and forth or save early. Like the picker today, the system Back gesture on the warmup page leaves the whole editor; Done is the way back to the pool.

### No muscle group bars on the warmup page

Warmups don't count toward tiers, and six cards with instructions need most of a phone screen. The pool, picker and forms keep the pinned bars.

### Controlled selector

The editor now owns the selection and passes it in. The old selector kept its own copy, seeded once on mount, which forced a `key` remount after the program loaded. With the warmup page mounting fresh each time it opens, a controlled component is simpler and can't drift from what Save stores.

### Order

The pool view lists chosen warmups in menu order, as the overview does. The stored `warmupExerciseIds` keep the order they were turned on in, as before; nothing reads that order.
