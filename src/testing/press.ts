import { act } from '@testing-library/react-native';
import type { screen } from '@testing-library/react-native';

/**
 * Presses a button without waiting for what it starts, for while a save is
 * held: `fireEvent.press` would wait for the save, and never finish. With
 * `times`, every press comes before the screen redraws, like a very quick
 * double tap.
 */
export async function pressWithoutWaiting(button: ReturnType<typeof screen.getByRole>, times = 1): Promise<void> {
  await act(async () => {
    for (let press = 0; press < times; press++) {
      button.props.onClick();
    }
  });
}
