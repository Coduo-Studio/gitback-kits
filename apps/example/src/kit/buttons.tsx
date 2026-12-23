import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { ACTION_TITLES, type GitbackAction } from "./actions";
import { useGitback } from "./GitbackProvider";
import { useTheme } from "./Look/theme";

type ButtonProps = { label?: string; style?: StyleProp<ViewStyle> };

function KitButton({ action, label = ACTION_TITLES[action], onPress, style }: ButtonProps & { action: GitbackAction; onPress: () => void }) {
  const { actions } = useGitback();
  const { colors, fontFamily, radius } = useTheme();
  if (!actions.includes(action)) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, { borderColor: colors.accent, borderRadius: radius }, style]}>
      <Text style={[styles.label, { color: colors.accent, fontFamily }]}>{label}</Text>
    </Pressable>
  );
}

export function FeedbackButton(props: ButtonProps) {
  const { openFeedback } = useGitback();
  return <KitButton {...props} action="feedback" onPress={openFeedback} />;
}

export function BugReportButton(props: ButtonProps) {
  const { openBugReport } = useGitback();
  return <KitButton {...props} action="bug" onPress={() => void openBugReport()} />;
}

export function FeatureRequestButton(props: ButtonProps) {
  const { openFeatureRequest } = useGitback();
  return <KitButton {...props} action="request" onPress={openFeatureRequest} />;
}

export function SupportButton(props: ButtonProps) {
  const { openSupport } = useGitback();
  return <KitButton {...props} action="support" onPress={openSupport} />;
}

const styles = StyleSheet.create({
  button: { paddingVertical: 12, paddingHorizontal: 16, borderWidth: 1, alignItems: "center" },
  label: { fontSize: 16, fontWeight: "600" },
});
