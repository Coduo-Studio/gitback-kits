import { useEffect, useState } from "react";
import { Keyboard, LayoutAnimation, Platform, useWindowDimensions, type KeyboardEvent } from "react-native";

const DEFAULT_KEYBOARD_MS = 250;

export function useKeyboardTop(animate: boolean): number | null {
  const { height: windowHeight } = useWindowDimensions();
  const [keyboard, setKeyboard] = useState<KeyboardEvent["endCoordinates"] | null>(null);

  useEffect(() => {
    const phase = Platform.OS === "ios" ? "Will" : "Did";
    const moveTo = (next: KeyboardEvent["endCoordinates"] | null, { duration, easing }: KeyboardEvent) => {
      if (animate) {
        const type = Platform.OS === "ios" ? (easing ?? "keyboard") : "easeInEaseOut";
        LayoutAnimation.configureNext({ duration: duration || DEFAULT_KEYBOARD_MS, update: { type } });
      }
      setKeyboard(next);
    };
    const show = Keyboard.addListener(`keyboard${phase}Show`, (event) => moveTo(event.endCoordinates, event));
    const hide = Keyboard.addListener(`keyboard${phase}Hide`, (event) => moveTo(null, event));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [animate]);

  if (!keyboard) return null;
  const topIsUnknownWithCrossFadeTransitions = keyboard.screenY === 0;
  return topIsUnknownWithCrossFadeTransitions ? windowHeight - keyboard.height : keyboard.screenY;
}
