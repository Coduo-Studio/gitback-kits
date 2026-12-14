import { useGitback } from "@gitback/expo";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View, useColorScheme } from "react-native";

type SettingsScreenProps = {
  onBack: () => void;
  shakeToReport: boolean;
  onShakeToReportChange: (on: boolean) => void;
};

const PALETTE = {
  light: { screen: "#f2f2f7", group: "#ffffff", text: "#000000", separator: "#c6c6c8", pressed: "#e5e5ea", chevron: "#c7c7cc" },
  dark: { screen: "#000000", group: "#1c1c1e", text: "#ffffff", separator: "#38383a", pressed: "#2c2c2e", chevron: "#5a5a5e" },
} as const;

type Palette = (typeof PALETTE)[keyof typeof PALETTE];

export const usePalette = (): Palette => PALETTE[useColorScheme() === "dark" ? "dark" : "light"];

export function SettingsScreen({ onBack, shakeToReport, onShakeToReportChange }: SettingsScreenProps) {
  const { openFeedback, openBugReport } = useGitback();
  const palette = usePalette();
  return (
    <View style={[styles.screen, { backgroundColor: palette.screen }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={12}>
          <Text style={styles.back}>Back</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
          Settings
        </Text>
      </View>
      <View style={[styles.group, { backgroundColor: palette.group }]}>
        <Row label="Send feedback" onPress={openFeedback} />
        <Row label="Report a bug" onPress={() => void openBugReport()} />
        <Row label="Shake to report a bug">
          <View>
            <Switch value={shakeToReport} onValueChange={onShakeToReportChange} accessibilityLabel="Shake to report a bug" />
          </View>
        </Row>
      </View>
    </View>
  );
}

function Row({ label, onPress, children }: { label: string; onPress?: () => void; children?: ReactNode }) {
  const palette = usePalette();
  const row = [styles.row, { borderBottomColor: palette.separator }];
  const content = (
    <>
      <Text style={[styles.rowLabel, { color: palette.text }]}>{label}</Text>
      {children ?? <Text style={[styles.chevron, { color: palette.chevron }]}>›</Text>}
    </>
  );
  if (!onPress) return <View style={row}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [row, pressed && { backgroundColor: palette.pressed }]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 64 },
  header: { paddingHorizontal: 16, gap: 8, marginBottom: 16 },
  back: { fontSize: 17, color: "#007aff" },
  title: { fontSize: 34, fontWeight: "700" },
  group: { marginHorizontal: 16, borderRadius: 10, overflow: "hidden" },
  row: {
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 17 },
  chevron: { fontSize: 22 },
});
