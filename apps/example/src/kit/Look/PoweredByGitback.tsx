import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "./theme";

const MARK_SIZE = 14;
const MARK_GAP = 1.5;
const HALF = (MARK_SIZE - MARK_GAP) / 2;

function GitbackMark({ color }: { color: string }) {
  return (
    <View style={styles.mark} accessible={false}>
      <View style={[styles.left, { backgroundColor: color }]} />
      <View style={styles.right}>
        <View style={[styles.topRight, { backgroundColor: color }]} />
        <View style={[styles.bottomRight, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function PoweredByGitback({ href, centered = false }: { href: string; centered?: boolean }) {
  const { colors, fontFamily } = useTheme();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Powered by Gitback.us" onPress={() => Linking.openURL(href)} style={[styles.row, centered && styles.centered]}>
      <Text style={[styles.label, { color: colors.muted, fontFamily }]}>Powered by</Text>
      <GitbackMark color={colors.text} />
      <Text style={[styles.label, styles.name, { color: colors.text, fontFamily }]}>Gitback.us</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, minHeight: 32, marginTop: 6, marginHorizontal: 18 },
  centered: { alignSelf: "center" },
  label: { fontSize: 13, lineHeight: 16 },
  name: { fontWeight: "600" },
  mark: { flexDirection: "row", gap: MARK_GAP, width: MARK_SIZE, height: MARK_SIZE },
  left: { width: HALF, height: MARK_SIZE, borderTopLeftRadius: HALF, borderBottomLeftRadius: HALF },
  right: { width: HALF, gap: MARK_GAP },
  topRight: { width: HALF, height: HALF, borderTopRightRadius: HALF },
  bottomRight: { width: HALF, height: HALF, borderRadius: 1.5 },
});
