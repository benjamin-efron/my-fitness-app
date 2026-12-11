import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet } from 'react-native';

import { MuscleGroupDrillIn } from './MuscleGroupDrillIn';
import { MuscleGroupTierSummary } from './MuscleGroupTierSummary';
import type { MuscleGroup, MuscleGroupTier, ProposedDelta } from './tiers';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

type Props = {
  /** What the bars draw. */
  tiers: MuscleGroupTier[];
  proposedDeltas?: Partial<Record<MuscleGroup, ProposedDelta>>;
  /** The program the drill-in describes, which can differ from what the bars draw (see the component's comment). */
  pool: ProgramExerciseTarget[];
  exercises: Exercise[];
};

/**
 * The tier summary as one button that opens the muscle group drill-in, with
 * the sheet's open state kept here so a screen only has to drop this in.
 *
 * The bars and the drill-in take separate inputs because a screen may draw
 * more on the bars than the program holds: the Weekly Plan editor previews
 * an unconfirmed weekly target on the bars, while its drill-in shows only
 * what's confirmed.
 */
export function TappableTierSummary({ tiers, proposedDeltas, pool, exercises }: Props) {
  const [open, setOpen] = useState(false);

  function openDrillIn() {
    // A keyboard left open by a form underneath would otherwise sit over the sheet.
    Keyboard.dismiss();
    setOpen(true);
  }

  return (
    <>
      <Pressable
        onPress={openDrillIn}
        accessibilityRole="button"
        accessibilityLabel="Show muscle group details"
        style={({ pressed }) => (pressed ? styles.pressed : undefined)}
      >
        <MuscleGroupTierSummary tiers={tiers} proposedDeltas={proposedDeltas} />
      </Pressable>
      <MuscleGroupDrillIn visible={open} onClose={() => setOpen(false)} pool={pool} exercises={exercises} />
    </>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.6,
  },
});
