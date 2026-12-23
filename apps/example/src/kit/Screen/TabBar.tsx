import { Pressable, StyleSheet, Text, View } from "react-native";
import type { GitbackAction } from "../actions";
import { Tint, TINT } from "../Look/controls";
import { useTheme, type ResolvedTheme } from "../Look/theme";

export const TAB_ORDER = ["bug", "feedback", "request", "support"] as const satisfies readonly GitbackAction[];

export const TAB_LABELS = { bug: "Bug", feedback: "Feedback", request: "Request", support: "Support" } as const satisfies Record<GitbackAction, string>;

const PADDING = 4;
const DARK_SELECTED_TINT = 0.22;
const SELECTED_SHADOW = "0px 1px 3px rgba(0, 0, 0, 0.12)";

const tabRadius = (theme: ResolvedTheme) => Math.max(theme.radius - PADDING, 4);

type TabBarProps = { tabs: readonly GitbackAction[]; selected: GitbackAction; disabled: boolean; onSelect: (tab: GitbackAction) => void };

export function TabBar({ tabs, selected, disabled, onSelect }: TabBarProps) {
  const theme = useTheme();
  const { colors, fontFamily } = theme;
  const borderRadius = tabRadius(theme);
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      <Tint opacity={TINT.strong} radius={theme.radius} />
      {tabs.map((tab) => {
        const isSelected = tab === selected;
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            disabled={disabled}
            hitSlop={{ top: PADDING, bottom: PADDING }}
            onPress={() => onSelect(tab)}
            style={[styles.tab, { borderRadius }, isSelected && { backgroundColor: colors.background, boxShadow: SELECTED_SHADOW }]}
          >
            {isSelected && theme.isDark ? <Tint opacity={DARK_SELECTED_TINT} radius={borderRadius} /> : null}
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, isSelected && styles.selectedLabel, { color: colors.text, fontFamily }]}>
              {TAB_LABELS[tab]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", height: 44, marginTop: 8, marginHorizontal: 16, padding: PADDING },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 15, lineHeight: 20, fontWeight: "500" },
  selectedLabel: { fontWeight: "600" },
});
