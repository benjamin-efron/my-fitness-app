import { act, fireEvent, screen } from '@testing-library/react-native';

import { read } from '@/data/database';

// Tests that replace `expo-router` use these too, so nothing here can import it.

/** Presses the button with this name, `times` in a row, waiting for each. */
export async function press(name: string | RegExp, times = 1): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await fireEvent.press(screen.getByRole('button', { name }));
  }
}

/**
 * Presses a button without waiting for what it starts, for while a save is
 * held: `fireEvent.press` would wait for the save, and never finish. With
 * `times`, every press comes before the screen redraws, like a very quick
 * double tap.
 */
export async function pressWithoutWaiting(button: ReturnType<typeof screen.getByRole>, times = 1): Promise<void> {
  await act(async () => {
    for (let i = 0; i < times; i += 1) {
      button.props.onClick();
    }
  });
}

/** Waits for every save so far, and then for what the screen does after it. */
export async function afterSaving(): Promise<void> {
  // A read waits its turn behind them, whatever it reads.
  await act(() => read(async () => {}));
}
