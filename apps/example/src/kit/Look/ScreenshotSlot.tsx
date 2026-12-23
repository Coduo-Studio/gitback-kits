import { Image, Pressable, StyleSheet, View } from "react-native";
import { QuietPill } from "./controls";
import { Glyph } from "./Glyph";
import { innerRadius, useTheme } from "./theme";

const THUMBNAIL = { width: 48, height: 60 } as const;
const REMOVE_SIZE = 24;
const REMOVE_RING = 2;
const REMOVE_CENTER_INSET = 4;
const REMOVE_OUTER = REMOVE_SIZE + 2 * REMOVE_RING;
const TAP_AREA = 44;
const ROOM_FOR_TAP_AREA = TAP_AREA / 2 - REMOVE_CENTER_INSET;
const GAP_ABOVE_THUMBNAIL = 12;

export function ScreenshotSlot({ uri, disabled, onAdd, onRemove }: { uri: string | null; disabled: boolean; onAdd: () => void; onRemove: () => void }) {
  const theme = useTheme();
  const { colors } = theme;
  if (!uri) return <QuietPill label="Add screenshot" before={<Glyph name="photo" size={18} color={colors.text} />} disabled={disabled} onPress={onAdd} />;
  const borderRadius = innerRadius(theme);
  return (
    <View style={[styles.slot, { opacity: disabled ? 0.5 : 1 }]}>
      <Image accessible accessibilityRole="image" accessibilityLabel="Screenshot" source={{ uri }} resizeMode="cover" style={[THUMBNAIL, { borderRadius }]} />
      <View pointerEvents="none" style={[styles.edge, { borderColor: colors.muted, borderRadius }]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove screenshot"
        disabled={disabled}
        onPress={onRemove}
        hitSlop={(TAP_AREA - REMOVE_OUTER) / 2}
        style={[styles.remove, { backgroundColor: colors.text, borderColor: colors.background }]}
      >
        <Glyph name="close" size={10} color={colors.background} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignSelf: "flex-start", paddingTop: ROOM_FOR_TAP_AREA, paddingRight: ROOM_FOR_TAP_AREA, marginTop: GAP_ABOVE_THUMBNAIL - ROOM_FOR_TAP_AREA },
  edge: { ...THUMBNAIL, position: "absolute", top: ROOM_FOR_TAP_AREA, left: 0, borderWidth: StyleSheet.hairlineWidth },
  remove: {
    position: "absolute",
    top: (TAP_AREA - REMOVE_OUTER) / 2,
    right: (TAP_AREA - REMOVE_OUTER) / 2,
    width: REMOVE_OUTER,
    height: REMOVE_OUTER,
    borderRadius: REMOVE_OUTER / 2,
    borderWidth: REMOVE_RING,
    alignItems: "center",
    justifyContent: "center",
  },
});
