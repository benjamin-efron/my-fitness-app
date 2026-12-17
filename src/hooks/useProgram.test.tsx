import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';

import { useProgram } from './useProgram';
import { withTarget } from '@/data/programChanges';
import { getProgram } from '@/data/programStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const added = (exerciseId: string) => ({ exerciseId, weeklySets: 3, reps: null, weight: null, restSeconds: 90 });

describe('useProgram', () => {
  beforeEach(() => AsyncStorage.clear());

  it('keeps every change when several come before the screen is drawn again', async () => {
    const { result } = await renderHook(() => useProgram());

    const { change } = result.current;
    await act(async () => {
      change((current) => withTarget(current, added('squat')));
      change((current) => withTarget(current, added('bench-press')));
    });

    expect((await getProgram())?.exercises).toEqual([added('squat'), added('bench-press')]);
    expect(result.current.program?.exercises).toHaveLength(2);
  });
});
