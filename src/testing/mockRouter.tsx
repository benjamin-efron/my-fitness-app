import { act } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';

/**
 * Stand-ins for parts of Expo Router, for tests of one screen on its own.
 * Jest only allows replacing it in the test file, and each adds a `router`
 * with only what its screen should use:
 *
 *   jest.mock('expo-router', () => ({
 *     ...jest.requireActual('@/testing/mockRouter'),
 *     router: { push: (...args: unknown[]) => mockPush(...args) },
 *   }));
 */

type Effect = () => void | (() => void);

/** Shows each screen's title as text, as the real header does. */
export const Stack = {
  Screen: ({ options }: { options: { title: string } }) => <Text>{options.title}</Text>,
};

let latestEffect: Effect = () => {};

/** Runs the effect once, when the screen opens, and keeps the latest one for `comeBackIntoView`. */
export function useFocusEffect(effect: Effect): void {
  useEffect(() => {
    latestEffect = effect;
  });
  useEffect(() => {
    effect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a changed effect must not run again until the screen comes back into view
  }, []);
}

/** Comes back to the screen, from Program say, without mounting it again. */
export async function comeBackIntoView(): Promise<void> {
  await act(async () => {
    latestEffect();
  });
}
