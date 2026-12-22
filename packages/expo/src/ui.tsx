import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type KeyboardEvent,
  type LayoutChangeEvent,
} from "react-native";
import { FAILURE_LINES, type FailureKind } from "./failures";
import type { ResolvedTheme } from "./theme";

export const PRIMARY_BUTTON_TEST_ID = "gitback-primary-button";
export const DIALOG_TEST_ID = "gitback-dialog";
export const NOT_SENT_TITLE = "Not sent";
export const HELD_TITLE = "Sent";

const SHELL_PADDING = 8;
const FOOTER_INSET = 26;
const FIELD_MIN_HEIGHT = 160;
const CLOSE_SIZE = 22;
const CLOSE_HIT_SLOP = 13;
const KEYBOARD_GAP = 16;
const TOP_CLEARANCE = 56;
const SCRIM = "rgba(0, 0, 0, 0.4)";
const CANCEL_TINT_OPACITY = 0.1;
const DISABLED_SUBMIT_TINT_OPACITY = 0.04;
const DISABLED_CANCEL_LABEL_OPACITY = 0.5;
const KEYBOARD_SHOW = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const KEYBOARD_HIDE = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
const DEFAULT_LIFT_MS = 250;

const wellRadius = (theme: ResolvedTheme) => theme.radius + SHELL_PADDING;
const shellRadius = (theme: ResolvedTheme) => wellRadius(theme) + SHELL_PADDING;

function useKeyboardLift() {
  const offset = useRef(new Animated.Value(0)).current;
  const frame = useRef({ y: 0, height: 0 });
  const keyboardTop = useRef<number | null>(null);
  const [roomBottom, setRoomBottom] = useState<number | null>(null);
  const { height: windowHeight } = useWindowDimensions();
  const maxHeight = roomBottom === null ? windowHeight - 2 * TOP_CLEARANCE : roomBottom - KEYBOARD_GAP - TOP_CLEARANCE;

  const settle = (duration = DEFAULT_LIFT_MS) => {
    const top = keyboardTop.current;
    const { y, height } = frame.current;
    const overlap = top === null ? 0 : Math.max(0, y + height + KEYBOARD_GAP - top);
    const lift = Math.min(overlap, Math.max(0, y - TOP_CLEARANCE));
    Animated.timing(offset, { toValue: -lift, duration, useNativeDriver: true }).start();
  };
  const settleRef = useRef(settle);
  settleRef.current = settle;

  useEffect(() => {
    const moveTo = (top: number | null, event: KeyboardEvent) => {
      keyboardTop.current = top;
      setRoomBottom(top);
      settleRef.current(event.duration || DEFAULT_LIFT_MS);
    };
    const show = Keyboard.addListener(KEYBOARD_SHOW, (event: KeyboardEvent) => moveTo(event.endCoordinates.screenY, event));
    const hide = Keyboard.addListener(KEYBOARD_HIDE, (event: KeyboardEvent) => moveTo(null, event));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const onLayout = (event: LayoutChangeEvent) => {
    frame.current = event.nativeEvent.layout;
    settle(0);
  };
  return { offset, maxHeight, onLayout };
}

export function Dialog({ theme, onClose, children }: { theme: ResolvedTheme; onClose: () => void; children: ReactNode }) {
  const lift = useKeyboardLift();
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="Dismiss" style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} onPress={onClose} />
        <Animated.View
          testID={DIALOG_TEST_ID}
          accessibilityViewIsModal
          onLayout={lift.onLayout}
          style={[
            styles.shell,
            {
              backgroundColor: theme.colors.background,
              borderRadius: shellRadius(theme),
              maxHeight: lift.maxHeight,
              transform: [{ translateY: lift.offset }],
            },
          ]}
        >
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.inset }]} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export function Well({ theme, title, onClose, children }: { theme: ResolvedTheme; title: string; onClose?: () => void; children?: ReactNode }) {
  const { colors, fontFamily } = theme;
  return (
    <View style={[styles.well, { backgroundColor: colors.background, borderRadius: wellRadius(theme) }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text, fontFamily }, onClose ? styles.titleBesideClose : null]}>
        {title}
      </Text>
      {onClose ? <CloseButton theme={theme} onPress={onClose} /> : null}
      {children}
    </View>
  );
}

function Tint({ theme, opacity, radius }: { theme: ResolvedTheme; opacity: number; radius: number }) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.text, opacity, borderRadius: radius }]} />;
}

function CloseButton({ theme, onPress }: { theme: ResolvedTheme; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      hitSlop={CLOSE_HIT_SLOP}
      onPress={onPress}
      style={({ pressed }) => [styles.close, { opacity: pressed ? 0.55 : 1 }]}
    >
      <Tint theme={theme} opacity={CANCEL_TINT_OPACITY} radius={CLOSE_SIZE / 2} />
      <Text style={[styles.closeGlyph, { color: theme.colors.muted }]}>✕</Text>
    </Pressable>
  );
}

export function Field({
  theme,
  label,
  value,
  onChangeText,
  maxLength,
  minHeight = FIELD_MIN_HEIGHT,
}: {
  theme: ResolvedTheme;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  maxLength: number;
  minHeight?: number;
}) {
  const { colors, fontFamily } = theme;
  return (
    <View style={styles.fieldRoom}>
      <View style={{ height: minHeight }} />
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        maxLength={maxLength}
        multiline
        autoFocus
        textAlignVertical="top"
        style={[styles.field, { color: colors.text, fontFamily }]}
      />
    </View>
  );
}

export function Footer({ children }: { children: ReactNode }) {
  return <View style={styles.footer}>{children}</View>;
}

export function Action({
  theme,
  tone,
  label,
  disabled = false,
  onPress,
}: {
  theme: ResolvedTheme;
  tone: "cancel" | "submit";
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors, fontFamily, radius } = theme;
  const filled = tone === "submit" && !disabled;
  const tint = tone === "cancel" ? CANCEL_TINT_OPACITY : DISABLED_SUBMIT_TINT_OPACITY;
  return (
    <Pressable
      testID={tone === "submit" ? PRIMARY_BUTTON_TEST_ID : undefined}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { borderRadius: radius, backgroundColor: filled ? colors.accent : "transparent", transform: [{ scale: pressed ? 0.97 : 1 }] },
      ]}
    >
      {filled ? null : <Tint theme={theme} opacity={tint} radius={radius} />}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.actionLabel,
          { fontFamily },
          filled ? { color: colors.background, fontWeight: "600" } : { color: colors.muted, opacity: disabled && tone === "cancel" ? DISABLED_CANCEL_LABEL_OPACITY : 1 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function FailureLine({ theme, failure }: { theme: ResolvedTheme; failure: FailureKind | null }) {
  if (!failure) return null;
  return (
    <Text accessibilityRole="alert" style={[styles.line, { color: theme.colors.text, fontFamily: theme.fontFamily }]}>
      {FAILURE_LINES[failure]}
    </Text>
  );
}

export function Line({ theme, children }: { theme: ResolvedTheme; children: string }) {
  return <Text style={[styles.line, { color: theme.colors.muted, fontFamily: theme.fontFamily }]}>{children}</Text>;
}

export function FailedStep({
  theme,
  failure,
  busy,
  onClose,
  onBack,
  onRetry,
}: {
  theme: ResolvedTheme;
  failure: FailureKind;
  busy: boolean;
  onClose: () => void;
  onBack: () => void;
  onRetry: () => void;
}) {
  return (
    <>
      <Well theme={theme} title={NOT_SENT_TITLE} onClose={onClose}>
        <FailureLine theme={theme} failure={failure} />
      </Well>
      <Footer>
        <Action theme={theme} tone="cancel" label="Back" onPress={onBack} />
        <Action theme={theme} tone="submit" label="Try again" disabled={busy} onPress={onRetry} />
      </Footer>
    </>
  );
}

export function HeldStep({ theme, onClose }: { theme: ResolvedTheme; onClose: () => void }) {
  return (
    <>
      <Well theme={theme} title={HELD_TITLE}>
        <Line theme={theme}>{FAILURE_LINES["held-for-review"]}</Line>
      </Well>
      <Footer>
        <Action theme={theme} tone="submit" label="Done" onPress={onClose} />
      </Footer>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  shell: {
    flexShrink: 1,
    width: "100%",
    maxWidth: 400,
    padding: SHELL_PADDING,
    paddingBottom: SHELL_PADDING + 10,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  well: { flexShrink: 1, padding: 20, gap: 16, overflow: "hidden" },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "600" },
  titleBesideClose: { paddingEnd: 36 },
  close: { position: "absolute", top: 23, right: 20, width: CLOSE_SIZE, height: CLOSE_SIZE, alignItems: "center", justifyContent: "center" },
  closeGlyph: { fontSize: 12, fontWeight: "600" },
  fieldRoom: { flexDirection: "row", flexShrink: 1 },
  field: { flex: 1, padding: 0, fontSize: 17, lineHeight: 24 },
  footer: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 16, marginHorizontal: FOOTER_INSET - SHELL_PADDING },
  action: { flex: 1, height: 44, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  actionLabel: { fontSize: 16, fontWeight: "500" },
  line: { fontSize: 17, lineHeight: 24 },
});
