import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { EMPTY_PROGRAM, takeRemoval } from '@/data/programChanges';
import type { Removal } from '@/data/programChanges';
import { getProgram, saveProgram } from '@/data/programStorage';
import type { Program } from '@/data/programStorage';

/**
 * The program, for the Program screens: read each time the screen comes into
 * view, and saved on every change. With nothing saved it's an empty program,
 * and the first change creates it.
 */
export function useProgram() {
  /** `null` until the program has been read. */
  const [program, setProgram] = useState<Program | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  // The latest program, which quick taps build on before the screen is drawn
  // again. It's `null` while the program is being read, so nothing can be
  // changed until then, and a slow read can't replace it with an older one.
  const latest = useRef<Program | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      // Taken now, so one that's never shown isn't offered on a later visit.
      const handedOver = takeRemoval();

      async function load() {
        const stored = await getProgram();
        if (!cancelled) {
          latest.current = stored ?? EMPTY_PROGRAM;
          setProgram(latest.current);
          setRemoval(handedOver);
        }
      }

      load();

      return () => {
        cancelled = true;
        latest.current = null;
        setRemoval(null);
      };
    }, [])
  );

  function show(next: Program) {
    latest.current = next;
    setProgram(next);
    void saveProgram(next);
  }

  /**
   * Changes the program and saves it. Give `removed` a name when the change
   * removes something, to offer undoing it. Any other change takes the offer
   * away. Returns the new program, or `null` if it hasn't been read yet.
   */
  function change(update: (current: Program) => Program, removed?: string): Program | null {
    const before = latest.current;
    if (!before) {
      return null;
    }
    const next = update(before);
    show(next);
    setRemoval(removed ? { name: removed, before } : null);
    return next;
  }

  function undo() {
    if (removal && latest.current) {
      show(removal.before);
      setRemoval(null);
    }
  }

  return { program, change, removal, undo };
}
