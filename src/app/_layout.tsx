import { Stack } from 'expo-router';

/**
 * On iOS 26 and later, expo-router's Stack makes the header transparent by
 * default (Liquid Glass) and lays every screen out from the top edge, so a
 * screen's first controls sit behind the header and can't be tapped. Only
 * scroll views that opt into automatic insets get pushed down, and none of
 * our screens start with one. Turning transparency off lays each screen out
 * below the header again, on every iOS version.
 */
export default function RootLayout() {
  return <Stack screenOptions={{ headerTransparent: false }} />;
}
