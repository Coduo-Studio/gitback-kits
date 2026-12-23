import { Linking, Pressable, Text } from "react-native";
import type { ResolvedTheme } from "./theme";

export function BoardLink({ theme, link }: { theme: ResolvedTheme; link: string | undefined }) {
  if (!link) return null;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Open on the Board" onPress={() => void Linking.openURL(link)} hitSlop={8}>
      <Text style={{ color: theme.colors.accent, fontFamily: theme.fontFamily, fontSize: 16 }}>Open on the Board</Text>
    </Pressable>
  );
}
