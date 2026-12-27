import { act, renderHook } from '@testing-library/react-native';

import { useProgram } from './useProgram';
import { deleteEverything } from '@/data/database';
import { withTarget } from '@/data/programChanges';
import { getProgram } from '@/data/programStorage';

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const added = (exerciseId: string) => ({ exerciseId, weeklySets: 3, reps: null, weight: null, restSeconds: 90 });

describe('useProgram', () => {
  afterEach(deleteEverything);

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
