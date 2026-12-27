import { act, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ComponentType } from 'react';
import { Text } from 'react-native';

import RootLayout from '@/app/_layout';

/** Helpers for tests that follow the user from screen to screen, with the real router. */

/**
 * Starts the app at this address, with no screen behind it. `screens` are the
 * ones the test can go to, by their path in `src/app/`. Home is a stand-in.
 */
export async function startAt(address: string, screens: Record<string, ComponentType>): Promise<void> {
  await renderRouter({ _layout: RootLayout, index: () => <Text>Home</Text>, ...screens }, { initialUrl: address });
}

/** Opens a screen on top of the one showing. */
export async function openOnTop(address: string): Promise<void> {
  await act(async () => router.push(address as never));
}

export async function goBack(): Promise<void> {
  await act(async () => router.back());
}

/** The address of the screen showing, such as `/program/pick?group=calves`. */
export function address(): string {
  return (screen as unknown as { getPathnameWithParams: () => string }).getPathnameWithParams();
}
