/**
 * PLACEHOLDER — not a real design system. The real theme
 * that replaces this file is "Visual theme" in
 * `openspec/roadmap.md`.
 *
 * CLAUDE.md points screens at "the existing theme system
 * (`src/constants/theme.ts`) for colors and typography", but no real
 * theme system has been built yet. This file is a minimal stand-in so
 * early screens have something to reference instead of hardcoding raw
 * colors in `StyleSheet.create`.
 *
 * It covers only what Exercise Calibration's list screen
 * (`openspec/specs/exercise-calibration/spec.md`) and
 * Program's muscle group tiers
 * (`openspec/specs/muscle-group-tiers/spec.md`)
 * need: the primary/secondary muscle highlight distinction, equipment
 * text, the calibrated badge, filter chip selection state, card/page
 * backgrounds, and per-tier bar colors. Do not extend this into a
 * full design system in place — replace it with one, and remove this
 * comment when you do.
 */

export const colors = {
  background: '#F2F2F7',
  cardBackground: '#FFFFFF',
  text: '#1C1C1E',
  textMuted: '#6B6B70',
  /** Text that needs attention but isn't an error, such as sets on days that don't add up. */
  warning: '#B54708',
  primaryMuscle: {
    background: '#FFE1D6',
    text: '#C2410C',
  },
  secondaryMuscle: {
    background: '#EEEEF0',
    text: '#8A8A8E',
  },
  equipment: '#48484A',
  calibratedBadge: {
    background: '#D1FADF',
    text: '#067647',
  },
  /** Actions that delete saved data for good, such as the debug tools' Clear. */
  danger: '#B42318',
  /** A logged set on the workout screen. */
  done: {
    background: '#D1FADF',
    text: '#067647',
  },
  /** The day being looked at on History's calendar, and the ring around today. */
  selected: '#007AFF',
  filterChip: {
    background: '#E5E5EA',
    backgroundSelected: '#1C1C1E',
    text: '#3A3A3C',
    textSelected: '#FFFFFF',
  },
} as const;

/**
 * One color per muscle-group tier reached, 0 (no tier yet, gray) to 5 —
 * the only thing distinguishing a bar's tier at a glance, since bars
 * carry no numbers.
 */
export const tierColors: Record<0 | 1 | 2 | 3 | 4 | 5, string> = {
  0: '#8E8E93',
  1: '#5AC8FA',
  2: '#007AFF',
  3: '#34C759',
  4: '#FF9500',
  5: '#FF3B30',
} as const;

export const typography = {
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
  },
  badge: {
    fontSize: 12,
    fontWeight: '600',
  },
} as const;
