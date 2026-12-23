import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Keyboard, LayoutAnimation, type LayoutAnimationConfig } from "react-native";

const OPEN_MS = 200;
const CONTENT_FADE_MS = 150;
const SPRING_MS = 350;
const CLOSED_SCALE = 0.96;

const contentFade = { duration: CONTENT_FADE_MS, type: "easeInEaseOut", property: "opacity" } as const;
const reducedFade = { duration: OPEN_MS, type: "easeInEaseOut", property: "opacity" } as const;

const SPRING_LAYOUT: LayoutAnimationConfig = {
  duration: SPRING_MS,
  create: contentFade,
  update: { type: "spring", springDamping: 1 },
  delete: contentFade,
};
const FADE_LAYOUT: LayoutAnimationConfig = { duration: OPEN_MS, create: reducedFade, delete: reducedFade };

function useReduceMotion(): boolean | null {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion, () => setReduceMotion(false));
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => subscription.remove();
  }, []);
  return reduceMotion;
}

export type ContentMotion = { reduceMotion: boolean; animateNextChange: () => void };

export type ModalMotion = ContentMotion & {
  opacity: Animated.Value;
  scale: Animated.AnimatedInterpolation<number> | number;
  close: () => void;
};

const contentMotion = (reduceMotion: boolean | null): ContentMotion => ({
  reduceMotion: reduceMotion ?? false,
  animateNextChange: () => LayoutAnimation.configureNext(reduceMotion ? FADE_LAYOUT : SPRING_LAYOUT),
});

export const useContentMotion = (): ContentMotion => contentMotion(useReduceMotion());

export function useModalMotion(onClosed: () => void): ModalMotion {
  const [opacity] = useState(() => new Animated.Value(0));
  const reduceMotion = useReduceMotion();
  const closing = useRef(false);

  useEffect(() => {
    if (reduceMotion === null || closing.current) return;
    Animated.timing(opacity, { toValue: 1, duration: OPEN_MS, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
  }, [opacity, reduceMotion]);

  return {
    ...contentMotion(reduceMotion),
    opacity,
    scale: reduceMotion ? 1 : opacity.interpolate({ inputRange: [0, 1], outputRange: [CLOSED_SCALE, 1] }),
    close: () => {
      if (closing.current) return;
      closing.current = true;
      Keyboard.dismiss();
      Animated.timing(opacity, { toValue: 0, duration: OPEN_MS, easing: Easing.in(Easing.ease), useNativeDriver: true }).start(onClosed);
    },
  };
}
