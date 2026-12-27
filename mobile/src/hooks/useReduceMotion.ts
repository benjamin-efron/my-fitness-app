import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Whether to avoid motion, following iOS's Reduce Motion setting, including
 * when it changes while the app is open. It's true until iOS has answered, so
 * nothing moves before it's allowed to.
 *
 * Reanimated has its own `useReducedMotion`, but that reads the setting only
 * when the app starts.
 */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    // Set once there's something newer than the first answer, or nobody left to hear it.
    let ignoreAnswer = false;

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => {
      ignoreAnswer = true;
      setReduceMotion(on);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(
      (on) => {
        if (!ignoreAnswer) {
          setReduceMotion(on);
        }
      },
      () => {} // Without an answer, keep avoiding motion.
    );

    return () => {
      ignoreAnswer = true;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}
