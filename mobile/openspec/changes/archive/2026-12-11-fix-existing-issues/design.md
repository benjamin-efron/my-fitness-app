## Context

Six of the seven items in the roadmap's "Fixes to what exists" section, done together because each is small and several touch the same screens.

## Decisions

**Duplicates are stopped in three places.** The picker shows an "In program" badge and opens the existing entry's edit form instead of the add form, because the user most likely wants to change that entry. Confirming replaces an entry with the same `exerciseId` instead of appending, so no code path can create a repeat. `getProgram()` drops repeats (keeping the first) because programs saved by earlier builds may already hold them, and editing either copy used to change both.

**Save goes back instead of replacing.** `router.replace('/program')` swapped the editor for a new overview but left the original overview mounted underneath with its old data, so pressing Back showed the stale program. Going back returns to the overview that opened the editor, and the overview now reloads on focus (`useFocusEffect`) rather than only on mount. When the editor was opened with nothing under it, Save still replaces, so it never strands the user.

**One filter component for the picker and the calibration list.** The roadmap asks for the calibration list's search and filters in the picker. Sharing `ExerciseFilterControls` and `applyExerciseFilters` keeps the two from drifting and means the later redesign of the filter pills happens once. Each screen keeps its own extra toggle ("Hide calibrated" on the list, "Calibrated only" in the picker) as a child of the shared controls. The picker keeps database order rather than the list's muscle-count sort, as before.

**Readable names come from a rule plus a few exceptions.** All ids are snake_case English, so replacing underscores and capitalizing the first letter is right for nearly all of them; `ez_bar` and `none` are spelled out by hand. Ids stay the stored and filtered values, so nothing in storage changes.

**Keyboard: a shared Done toolbar.** The number pads have no return key and the notes field is multi-line, so there was no way to close the keyboard. An iOS `InputAccessoryView` with one Done button serves every field. `automaticallyAdjustKeyboardInsets` lets the scroll view bring the notes field above the keyboard, and dragging the form dismisses it too.

**Set counts on the overview.** The overview is where the user reviews a saved program, so it is the natural home for the detail view; the editor stays focused on editing with just the summary. Bars now carry their muscle name, because with several selected nothing else said which bar was which.

## Not done

The roadmap's item about sideways-scrolling filter pills asks for a better design, which is a judgment call worth its own small change; with the controls now shared, it can be made in one place.
