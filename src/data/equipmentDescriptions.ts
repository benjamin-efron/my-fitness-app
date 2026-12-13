/**
 * A short description of each kind of equipment in `data/exercises.json`,
 * keyed by its raw id, for the descriptions on My Gym (see
 * `openspec/specs/my-gym/spec.md`). Written by hand, one or two plain
 * sentences each, because the exercise database has none. A test checks
 * that every equipment id in the database has one.
 */
const DESCRIPTIONS: Record<string, string> = {
  band: 'Elastic resistance bands, either loops or with handles, often anchored to a post or a door.',
  barbell: 'A long bar, usually 45 lb (20 kg), loaded with weight plates on each end. Used with a rack or a bench.',
  bodyweight:
    'Your own body weight. Some of these exercises need something to hold or step onto, such as a pull-up bar, a bench or a box.',
  cable:
    'A weight stack that pulls a cable through a pulley you can set high or low, with handles you can swap.',
  dumbbell: 'Short weights held in one hand each, either fixed or adjustable.',
  ez_bar: 'A short barbell with a zigzag bend that is easier on the wrists, mostly for curls and triceps work.',
  kettlebell: 'A cast iron ball with a handle on top, used for swings, goblet squats and carries.',
  landmine:
    'A barbell with one end held in a pivot on the floor, or wedged into a corner, so the other end moves in an arc.',
  machine:
    'Weight stack or plate loaded machines built for one movement, such as a leg press or a chest press. Ticking this assumes your gym has the usual range of them.',
  none: 'Needs nothing at all.',
  plate: 'A loose weight plate, like the ones that load a barbell, held in your hands.',
  smith_machine:
    'A barbell fixed on vertical rails, so it only moves straight up and down and can be hooked in place at any height.',
  suspension: 'Straps hung from an anchor point, such as a TRX, used with your own body weight.',
  trap_bar: 'A six-sided bar you stand inside, with handles at your sides. Mostly used for deadlifts and carries.',
};

/** The description for a raw equipment id, or `undefined` when there isn't one. */
export function equipmentDescription(equipment: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(DESCRIPTIONS, equipment) ? DESCRIPTIONS[equipment] : undefined;
}
