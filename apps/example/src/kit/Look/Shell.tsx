import { useEffect, useState, type ReactNode } from "react";
import { Animated, Keyboard, LayoutAnimation, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type KeyboardEvent } from "react-native";
import { CloseButton, Tint, TINT } from "./controls";
import type { ModalMotion } from "./motion";
import { SHELL_PADDING, shellRadius, useTheme, wellRadius } from "./theme";

export const MODAL_TEST_ID = "gitback-modal";
export const STAGE_TEST_ID = "gitback-stage";

const TOP_CLEARANCE = 56;
const KEYBOARD_GAP = 16;
const SCRIM = "rgba(0, 0, 0, 0.4)";
const SHADOW = "0px 12px 24px rgba(0, 0, 0, 0.25)";
const DEFAULT_KEYBOARD_MS = 250;

function useKeyboardTop(animate: boolean): number | null {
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

export function Shell({ motion, locked = false, children }: { motion: ModalMotion; locked?: boolean; children: ReactNode }) {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const [stageHeight, setStageHeight] = useState(windowHeight);
  const keyboardTop = useKeyboardTop(!motion.reduceMotion);
  const radius = shellRadius(theme);
  const close = () => {
    if (!locked) motion.close();
  };
  return (
    <Modal testID={MODAL_TEST_ID} visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM, opacity: motion.opacity }]} />
      <Pressable accessibilityLabel="Dismiss" style={StyleSheet.absoluteFill} onPress={close} />
      <View
        testID={STAGE_TEST_ID}
        pointerEvents="box-none"
        onLayout={(event) => setStageHeight(event.nativeEvent.layout.height)}
        style={[
          styles.stage,
          keyboardTop === null
            ? { justifyContent: "center", paddingBottom: TOP_CLEARANCE }
            : { justifyContent: "flex-end", paddingBottom: Math.max(0, stageHeight - keyboardTop) + KEYBOARD_GAP },
        ]}
      >
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={close}
          style={[
            styles.shell,
            { backgroundColor: theme.colors.background, borderRadius: radius, boxShadow: SHADOW, opacity: motion.opacity, transform: [{ scale: motion.scale }] },
          ]}
        >
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.inset, borderRadius: radius }]} />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { borderColor: theme.colors.text, borderRadius: radius, borderWidth: StyleSheet.hairlineWidth, opacity: TINT.strong },
            ]}
          />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export function Well({ title, onClose, busy = false, children }: { title: string; onClose?: () => void; busy?: boolean; children?: ReactNode }) {
  const theme = useTheme();
  const { colors, fontFamily } = theme;
  return (
    <View style={[styles.well, { backgroundColor: colors.background, borderRadius: wellRadius(theme) }]}>
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: colors.text, fontFamily }]}>
        {title}
      </Text>
      {onClose ? <CloseButton disabled={busy} onPress={onClose} /> : null}
      {children}
    </View>
  );
}

export function Footer({ children }: { children: ReactNode }) {
  return <View style={styles.footer}>{children}</View>;
}

export function Divider() {
  return (
    <View style={styles.divider}>
      <Tint opacity={TINT.strong} />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: "center", paddingHorizontal: 24, paddingTop: TOP_CLEARANCE },
  shell: { flexShrink: 1, width: "100%", maxWidth: 400, padding: SHELL_PADDING, paddingBottom: 12 },
  well: { flexShrink: 1, padding: 20, paddingBottom: 16 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "600", paddingRight: 40 },
  footer: { flexDirection: "row", gap: 14, marginTop: 12, marginHorizontal: 18 },
  divider: { height: 1, marginTop: 16 },
});
