import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Glyph, type GlyphName } from "./Glyph";
import { useTheme } from "./theme";

export const PRIMARY_BUTTON_TEST_ID = "gitback-primary-button";
export const TINT = { quiet: 0.06, strong: 0.1 } as const;

export const BUSY_OPACITY = 0.5;
const OFF_OPACITY = 0.35;
const PRESSED_SCALE = 0.97;
const CLOSE_SIZE = 30;
export const TAP_AREA = 44;
const QUIET_HEIGHT = 36;

export const pressedScale = (pressed: boolean) => ({ transform: [{ scale: pressed ? PRESSED_SCALE : 1 }] });

export function Tint({ opacity, radius = 0 }: { opacity: number; radius?: number }) {
  const { colors } = useTheme();
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.text, opacity, borderRadius: radius }]} />;
}

export function CloseButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      disabled={disabled}
      hitSlop={(TAP_AREA - CLOSE_SIZE) / 2}
      onPress={onPress}
      style={({ pressed }) => [styles.close, { opacity: disabled ? BUSY_OPACITY : 1 }, pressedScale(pressed)]}
    >
      <Tint opacity={TINT.strong} radius={CLOSE_SIZE / 2} />
      <Glyph name="close" size={12} color={colors.muted} />
    </Pressable>
  );
}

export function CancelPill({ label, disabled = false, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  const { colors, fontFamily, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, { opacity: disabled ? BUSY_OPACITY : 1 }, pressedScale(pressed)]}
    >
      <Tint opacity={TINT.strong} radius={radius} />
      <Text numberOfLines={1} style={[styles.pillLabel, { color: colors.text, fontFamily }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function PrimaryPill({ label, disabled = false, busyLabel, onPress }: { label: string; disabled?: boolean; busyLabel?: string; onPress: () => void }) {
  const { colors, fontFamily, radius } = useTheme();
  const busy = busyLabel !== undefined;
  return (
    <Pressable
      testID={PRIMARY_BUTTON_TEST_ID}
      accessibilityRole="button"
      accessibilityLabel={busyLabel ?? label}
      accessibilityState={{ busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, { backgroundColor: colors.accent, borderRadius: radius, opacity: disabled ? OFF_OPACITY : 1 }, pressedScale(pressed)]}
    >
      {busy ? (
        <ActivityIndicator color={colors.background} />
      ) : (
        <Text numberOfLines={1} style={[styles.pillLabel, styles.primaryLabel, { color: colors.background, fontFamily }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function QuietPill({
  label,
  role = "button",
  before,
  after,
  disabled = false,
  onPress,
}: {
  label: string;
  role?: "button" | "link";
  before?: ReactNode;
  after?: ReactNode;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors, fontFamily, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={(TAP_AREA - QUIET_HEIGHT) / 2}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quiet,
        { paddingLeft: before ? 12 : 14, paddingRight: after ? 12 : 14, opacity: disabled ? BUSY_OPACITY : 1 },
        pressedScale(pressed),
      ]}
    >
      <Tint opacity={TINT.quiet} radius={radius} />
      {before}
      <Text style={[styles.quietLabel, { color: colors.text, fontFamily }]}>{label}</Text>
      {after}
    </Pressable>
  );
}

export function RoundButton({
  glyph,
  label,
  primary = false,
  busy = false,
  disabled = false,
  onPress,
}: {
  glyph: GlyphName;
  label: string;
  primary?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors, radius } = useTheme();
  const color = primary ? colors.background : colors.text;
  return (
    <Pressable
      testID={primary ? PRIMARY_BUTTON_TEST_ID : undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        { borderRadius: radius, opacity: disabled ? OFF_OPACITY : 1 },
        primary && { backgroundColor: colors.accent },
        pressedScale(pressed),
      ]}
    >
      {primary ? null : <Tint opacity={TINT.quiet} radius={radius} />}
      {busy ? <ActivityIndicator color={color} /> : <Glyph name={glyph} size={primary ? 20 : 22} color={color} />}
    </Pressable>
  );
}

export function ErrorLine({ children, style }: { children: string; style?: StyleProp<ViewStyle> }) {
  const { colors, fontFamily } = useTheme();
  return (
    <View style={[styles.error, style]}>
      <View style={styles.errorGlyph}>
        <Glyph name="warning" size={18} color={colors.text} />
      </View>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.errorText, { color: colors.text, fontFamily }]}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  close: {
    position: "absolute",
    top: 19,
    right: 16,
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: { flex: 1, height: TAP_AREA, alignItems: "center", justifyContent: "center" },
  pillLabel: { fontSize: 16, lineHeight: 20, fontWeight: "500" },
  primaryLabel: { fontWeight: "600" },
  quiet: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, height: QUIET_HEIGHT, marginTop: 12 },
  quietLabel: { fontSize: 15, lineHeight: 20, fontWeight: "500" },
  round: { width: TAP_AREA, height: TAP_AREA, alignItems: "center", justifyContent: "center" },
  error: { flexDirection: "row", gap: 8, marginTop: 12, marginHorizontal: 18 },
  errorGlyph: { marginTop: 1 },
  errorText: { flex: 1, fontSize: 15, lineHeight: 20 },
});
