import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { useGitback } from "./GitbackProvider";
import { useTheme } from "./Look/theme";

type ButtonProps = { label?: string; style?: StyleProp<ViewStyle> };

function KitButton({ label, onPress, style }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const { colors, fontFamily, radius } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, { borderColor: colors.accent, borderRadius: radius }, style]}>
      <Text style={[styles.label, { color: colors.accent, fontFamily }]}>{label}</Text>
    </Pressable>
  );
}

export function FeedbackButton({ label = "Send feedback", style }: ButtonProps) {
  const { openFeedback } = useGitback();
  return <KitButton label={label} onPress={openFeedback} style={style} />;
}

export function BugReportButton({ label = "Report a bug", style }: ButtonProps) {
  const { openBugReport } = useGitback();
  return <KitButton label={label} onPress={() => void openBugReport()} style={style} />;
}

const styles = StyleSheet.create({
  button: { paddingVertical: 12, paddingHorizontal: 16, borderWidth: 1, alignItems: "center" },
  label: { fontSize: 16, fontWeight: "600" },
});
