import { Accelerometer } from "expo-sensors";
import { useEffect } from "react";
import { useGitback } from "./GitbackProvider";

export const SHAKE_THRESHOLD_G = 2.5;
export const SHAKE_COOLDOWN_SECONDS = 1;
const SAMPLE_INTERVAL_MS = 100;

export function useShakeToReport(enabled = false) {
  const { actions, openBugReport } = useGitback();

  const listens = enabled && actions.includes("bug");

  useEffect(() => {
    if (!listens || __DEV__) return;
    let lastShakeAt = -Infinity;
    Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
    const subscription = Accelerometer.addListener(({ x, y, z, timestamp }) => {
      if (Math.hypot(x, y, z) < SHAKE_THRESHOLD_G) return;
      if (timestamp - lastShakeAt < SHAKE_COOLDOWN_SECONDS) return;
      lastShakeAt = timestamp;
      void openBugReport();
    });
    return () => subscription.remove();
  }, [listens, openBugReport]);
}
