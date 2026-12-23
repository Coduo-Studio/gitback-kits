import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View, useColorScheme } from "react-native";
import { ACTION_TITLES, FEEDBACK_SUPPORT_TITLE, SHAKE_TO_REPORT_LABEL, useGitback, type GitbackAction } from "./src/kit";

export type ShakeOpens = "modal" | "one-screen" | null;

type SettingsScreenProps = {
  onBack: () => void;
  onOpenOneScreen: () => void;
  shakeOpens: ShakeOpens;
  onShakeOpensChange: (opens: ShakeOpens) => void;
};

const PALETTE = {
  light: { screen: "#f2f2f7", group: "#ffffff", text: "#000000", separator: "#c6c6c8", pressed: "#e5e5ea", chevron: "#c7c7cc", link: "#007aff" },
  dark: { screen: "#000000", group: "#1c1c1e", text: "#ffffff", separator: "#38383a", pressed: "#2c2c2e", chevron: "#5a5a5e", link: "#0a84ff" },
} as const;

type Palette = (typeof PALETTE)[keyof typeof PALETTE];

export const usePalette = (): Palette => PALETTE[useColorScheme() === "dark" ? "dark" : "light"];

export function SettingsScreen({ onBack, onOpenOneScreen, shakeOpens, onShakeOpensChange }: SettingsScreenProps) {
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
      <Group title="Modals">
        {actions.map((action, index) => (
          <Row key={action} label={ACTION_TITLES[action]} last={!canReportBugs && index === actions.length - 1} onPress={open[action]} />
        ))}
        {canReportBugs ? (
          <ShakeRow on={shakeOpens === "modal"} spokenLabel={SHAKE_TO_REPORT_LABEL} onChange={(on) => onShakeOpensChange(on ? "modal" : null)} />
        ) : null}
      </Group>
      {actions.length > 0 ? (
        <Group title="One screen">
          <Row label={FEEDBACK_SUPPORT_TITLE} last={!canReportBugs} onPress={onOpenOneScreen} />
          {canReportBugs ? (
            <ShakeRow
              on={shakeOpens === "one-screen"}
              spokenLabel={`${SHAKE_TO_REPORT_LABEL} on one screen`}
              onChange={(on) => onShakeOpensChange(on ? "one-screen" : null)}
            />
          ) : null}
        </Group>
      ) : null}
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const palette = usePalette();
  return (
    <>
      <Text accessibilityRole="header" style={styles.groupTitle}>
        {title}
      </Text>
      <View style={[styles.group, { backgroundColor: palette.group }]}>{children}</View>
    </>
  );
}

function ShakeRow({ on, spokenLabel, onChange }: { on: boolean; spokenLabel: string; onChange: (on: boolean) => void }) {
  return (
    <Row label={SHAKE_TO_REPORT_LABEL} last>
      <View>
        <Switch value={on} onValueChange={onChange} accessibilityLabel={spokenLabel} />
      </View>
    </Row>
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
  groupTitle: { marginHorizontal: 32, marginBottom: 6, fontSize: 13, lineHeight: 18, color: "#8e8e93" },
  group: { marginHorizontal: 16, marginBottom: 24, borderRadius: 10, overflow: "hidden" },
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
