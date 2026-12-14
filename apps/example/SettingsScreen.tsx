import { useGitback } from "@gitback/expo";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

type SettingsScreenProps = {
  onBack: () => void;
  shakeToReport: boolean;
  onShakeToReportChange: (on: boolean) => void;
};

export function SettingsScreen({ onBack, shakeToReport, onShakeToReportChange }: SettingsScreenProps) {
  const { openFeedback, openBugReport } = useGitback();
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={12}>
          <Text style={styles.back}>Back</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          Settings
        </Text>
      </View>
      <View style={styles.group}>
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
  const content = (
    <>
      <Text style={styles.rowLabel}>{label}</Text>
      {children ?? <Text style={styles.chevron}>›</Text>}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f2f2f7", paddingTop: 64 },
  header: { paddingHorizontal: 16, gap: 8, marginBottom: 16 },
  back: { fontSize: 17, color: "#007aff" },
  title: { fontSize: 34, fontWeight: "700" },
  group: { marginHorizontal: 16, borderRadius: 10, backgroundColor: "#fff", overflow: "hidden" },
  row: {
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#c6c6c8",
  },
  pressed: { backgroundColor: "#e5e5ea" },
  rowLabel: { fontSize: 17 },
  chevron: { fontSize: 22, color: "#c7c7cc" },
});
