import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { useReduceMotion } from './useReduceMotion';

/** Stands in for iOS's setting: says when it answers, and when it changes. */
function mockSetting() {
  let answer = (_on: boolean) => {};
  let fail = () => {};
  let change = (_on: boolean) => {};
  const remove = jest.fn();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockReturnValue(
    new Promise((resolve, reject) => {
      answer = resolve;
      fail = () => reject(new Error('no answer'));
    })
  );
  const listen = jest.mocked(AccessibilityInfo.addEventListener).mockClear().mockImplementation(((
    _event: string,
    handler: (on: boolean) => void
  ) => {
    change = handler;
    return { remove };
  }) as unknown as typeof AccessibilityInfo.addEventListener);

  return {
    answer: (on: boolean) => act(async () => answer(on)),
    fail: () => act(async () => fail()),
    change: (on: boolean) => act(async () => change(on)),
    listen,
    remove,
  };
}

describe('useReduceMotion', () => {
  it('avoids motion until iOS has answered', async () => {
    const setting = mockSetting();
    const { result } = await renderHook(useReduceMotion);

    expect(result.current).toBe(true);

    await setting.answer(true);
    expect(result.current).toBe(true);
  });

  it('allows motion once iOS says Reduce Motion is off', async () => {
    const setting = mockSetting();
    const { result } = await renderHook(useReduceMotion);

    await setting.answer(false);

    expect(result.current).toBe(false);
  });

  it('follows the setting when it changes while the app is open', async () => {
    const setting = mockSetting();
    const { result } = await renderHook(useReduceMotion);
    await setting.answer(false);
    expect(setting.listen).toHaveBeenCalledWith('reduceMotionChanged', expect.any(Function));

    await setting.change(true);
    expect(result.current).toBe(true);

    await setting.change(false);
    expect(result.current).toBe(false);
  });

  it.each([true, false])('keeps a change that arrives before the first answer (%s)', async (changed) => {
    const setting = mockSetting();
    const { result } = await renderHook(useReduceMotion);

    await setting.change(changed);
    await setting.answer(!changed);

    expect(result.current).toBe(changed);
  });

  it("avoids motion if the setting can't be read", async () => {
    const setting = mockSetting();
    const { result } = await renderHook(useReduceMotion);

    await setting.fail();

    expect(result.current).toBe(true);
  });

  it('stops listening once the screen closes', async () => {
    const setting = mockSetting();
    const { unmount } = await renderHook(useReduceMotion);
    expect(setting.remove).not.toHaveBeenCalled();

    await unmount();

    expect(setting.remove).toHaveBeenCalledTimes(1);
  });
});
