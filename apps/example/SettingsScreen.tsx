import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View, useColorScheme } from "react-native";
import { ACTION_TITLES, useGitback, type GitbackAction } from "./src/kit";

type SettingsScreenProps = {
  onBack: () => void;
  shakeToReport: boolean;
  onShakeToReportChange: (on: boolean) => void;
};

const PALETTE = {
  light: { screen: "#f2f2f7", group: "#ffffff", text: "#000000", separator: "#c6c6c8", pressed: "#e5e5ea", chevron: "#c7c7cc", link: "#007aff" },
  dark: { screen: "#000000", group: "#1c1c1e", text: "#ffffff", separator: "#38383a", pressed: "#2c2c2e", chevron: "#5a5a5e", link: "#0a84ff" },
} as const;

type Palette = (typeof PALETTE)[keyof typeof PALETTE];

export const usePalette = (): Palette => PALETTE[useColorScheme() === "dark" ? "dark" : "light"];

export function SettingsScreen({ onBack, shakeToReport, onShakeToReportChange }: SettingsScreenProps) {
  const { actions, openFeedback, openBugReport, openFeatureRequest, openSupport } = useGitback();
  const open: Record<GitbackAction, () => void> = {
    feedback: openFeedback,
    bug: () => void openBugReport(),
    request: openFeatureRequest,
    support: openSupport,
  };
  const canReportBugs = actions.includes("bug");
  const palette = usePalette();
  return (
    <View style={[styles.screen, { backgroundColor: palette.screen }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={12}>
          <Text style={[styles.back, { color: palette.link }]}>Back</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
          Settings
        </Text>
      </View>
      <View style={[styles.group, { backgroundColor: palette.group }]}>
        {actions.map((action, index) => (
          <Row key={action} label={ACTION_TITLES[action]} last={!canReportBugs && index === actions.length - 1} onPress={open[action]} />
        ))}
        {canReportBugs ? (
          <Row label="Shake to report a bug" last>
            <View>
              <Switch value={shakeToReport} onValueChange={onShakeToReportChange} accessibilityLabel="Shake to report a bug" />
            </View>
          </Row>
        ) : null}
      </View>
    </View>
  );
}

function Row({ label, last = false, onPress, children }: { label: string; last?: boolean; onPress?: () => void; children?: ReactNode }) {
  const palette = usePalette();
  const row = [styles.row, { borderBottomColor: palette.separator, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth }];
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
  back: { fontSize: 17, lineHeight: 22 },
  title: { fontSize: 34, lineHeight: 41, fontWeight: "700" },
  group: { marginHorizontal: 16, borderRadius: 10, overflow: "hidden" },
  row: {
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowLabel: { fontSize: 17 },
  chevron: { fontSize: 22 },
});
