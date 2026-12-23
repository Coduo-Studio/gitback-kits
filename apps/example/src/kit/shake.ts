import { Accelerometer } from "expo-sensors";
import { useEffect, useEffectEvent } from "react";
import { useGitback, type ShowBugScreen } from "./context";

export const SHAKE_THRESHOLD_G = 2.5;
export const SHAKE_COOLDOWN_SECONDS = 1;
const SAMPLE_INTERVAL_MS = 100;

export function useShakeToReport(enabled = false, showScreen?: ShowBugScreen) {
  const { actions, openBugReport, openBugScreen } = useGitback();

  const listens = enabled && actions.includes("bug");
  const onShake = useEffectEvent(() => void (showScreen ? openBugScreen(showScreen) : openBugReport()));

  useEffect(() => {
    if (!listens || __DEV__) return;
    let lastShakeAt = -Infinity;
    Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
    const subscription = Accelerometer.addListener(({ x, y, z, timestamp }) => {
      if (Math.hypot(x, y, z) < SHAKE_THRESHOLD_G) return;
      if (timestamp - lastShakeAt < SHAKE_COOLDOWN_SECONDS) return;
      lastShakeAt = timestamp;
      onShake();
    });
    return () => subscription.remove();
  }, [listens]);
}
