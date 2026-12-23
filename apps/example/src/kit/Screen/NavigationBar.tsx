import { useEffect, useEffectEvent } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { FEEDBACK_SUPPORT_TITLE } from "../actions";
import { pressedScale, TAP_AREA } from "../Look/controls";
import { Glyph } from "../Look/Glyph";
import { useTheme } from "../Look/theme";

export function NavigationBar({ onBack }: { onBack: () => void }) {
  const { colors, fontFamily } = useTheme();
  const isAndroid = Platform.OS === "android";
  const leave = useEffectEvent(() => {
    onBack();
    return true;
  });

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => leave());
    return () => subscription.remove();
  }, []);

  return (
    <View style={isAndroid ? styles.androidBar : styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={({ pressed }) => [styles.back, pressedScale(pressed)]}>
        <Glyph name={isAndroid ? "backArrow" : "backChevron"} size={isAndroid ? 24 : 22} color={colors.text} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={[isAndroid ? styles.androidTitle : styles.title, { color: colors.text, fontFamily }]}>
        {FEEDBACK_SUPPORT_TITLE}
      </Text>
      {isAndroid ? null : <View style={styles.back} />}
    </View>
  );
}

const bar = { flexDirection: "row", alignItems: "center", paddingHorizontal: 4 } as const;

const styles = StyleSheet.create({
  bar: { ...bar, height: 44 },
  androidBar: { ...bar, height: 52, gap: 12 },
  back: { width: TAP_AREA, height: TAP_AREA, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center", fontSize: 17, lineHeight: 22, fontWeight: "600" },
  androidTitle: { flex: 1, fontSize: 20, lineHeight: 26, fontWeight: "500" },
});
