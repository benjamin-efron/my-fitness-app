## Context

The weekly target form's four fields use number pads, which have no return key, so the only way to close the keyboard was the `InputAccessoryView` Done toolbar. On a real iPhone (Expo SDK 58, React Native 0.88, iOS 26) it didn't help. Why the toolbar fails isn't known: Jest and the web screenshots render it inline, so nothing here can show what iOS does with it.

## Decisions

**Don't depend on the toolbar alone.** Rather than guess at the toolbar's cause without a phone to test on, the editor gets two more ways to close the keyboard that use plain scroll view behavior, which iOS has supported for a long time:

- `keyboardShouldPersistTaps="handled"`: a tap on anything that isn't a button or field closes the keyboard, and buttons such as Confirm still work on the first tap.
- `keyboardDismissMode="on-drag"`: any drag of the page closes the keyboard. `"interactive"` (as in Messages) only closes it when the finger drags down into the keyboard, which is easy to miss.

The toolbar stays, since it works wherever iOS shows it.

**Scroll everything below the tier summary, except the picker.** The editor was a plain `View`, so the keyboard covered the lower fields and Confirm, and a long pool cut off Save. Putting the pool and forms views in one `ScrollView` fixes both. The tier summary stays pinned above it, because the spec keeps it in view in every state, and its live overlay is what you watch while typing a set count. The picker keeps its plain `View`, because its exercise list is a `FlatList`, and a list inside a scroll view of the same direction stops scrolling on its own and loses its windowing.

**`automaticallyAdjustKeyboardInsets`** adds the keyboard's height to the scrollable area, so Confirm can be scrolled above the keyboard. The calibration form already uses it. React Native has an open report (react-native#57755) of a leftover blank space at the bottom of a scroll view when one using this prop is removed while the keyboard is still animating. Here the scroll view stays mounted while switching between the pool and the forms; it's removed only when the picker opens or after Save, when the keyboard is normally closed. If the blank space ever shows up, removing this prop is the fix.
