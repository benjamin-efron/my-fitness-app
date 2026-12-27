import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

/**
 * How each part of the tier bars on screen moves to a new place, by testID.
 * In Jest, Reanimated moves these settings from `style` to `jestInlineStyle`. In
 * tests with the real router they stay in `style`, since its testing library
 * replaces Reanimated.
 */
export function barMotion(testID: RegExp) {
  return screen.getAllByTestId(testID).map((part) => {
    const { transitionProperty, transitionDuration } = StyleSheet.flatten([part.props.style, part.props.jestInlineStyle]);
    return { transitionProperty, transitionDuration };
  });
}

export const MOVES = { transitionProperty: ['width', 'backgroundColor'], transitionDuration: 250 };
export const STAYS_STILL = { transitionProperty: ['width', 'backgroundColor'], transitionDuration: 0 };
