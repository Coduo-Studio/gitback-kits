import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { FAILURE_LINES, type FailureKind } from "./failures";
import type { ResolvedTheme } from "./theme";

export const PRIMARY_BUTTON_TEST_ID = "gitback-primary-button";

export function Sheet({ title, theme, onClose, children }: { title: string; theme: ResolvedTheme; onClose: () => void; children: ReactNode }) {
  const { colors, fontFamily } = theme;
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text, fontFamily }]}>
            {title}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12}>
            <Text style={{ color: colors.muted, fontFamily, fontSize: 16 }}>Close</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={[styles.body, { gap: 12 }]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

export function Field({ theme, label, value, onChangeText, placeholder }: { theme: ResolvedTheme; label: string; value: string; onChangeText: (text: string) => void; placeholder: string }) {
  const { colors, fontFamily, radius } = theme;
  return (
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      multiline
      style={[styles.field, { color: colors.text, borderColor: colors.muted, borderRadius: radius, fontFamily }]}
    />
  );
}

export function PrimaryButton({ theme, label, disabled, onPress }: { theme: ResolvedTheme; label: string; disabled: boolean; onPress: () => void }) {
  const { colors, fontFamily, radius } = theme;
  return (
    <Pressable
      testID={PRIMARY_BUTTON_TEST_ID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.primary, { backgroundColor: colors.accent, borderRadius: radius, opacity: disabled ? 0.5 : 1 }]}
    >
      <Text style={[styles.primaryLabel, { color: colors.background, fontFamily }]}>{label}</Text>
    </Pressable>
  );
}

export function FailureLine({ theme, failure }: { theme: ResolvedTheme; failure: FailureKind | null }) {
  if (!failure) return null;
  return (
    <Text accessibilityRole="alert" style={{ color: theme.colors.text, fontFamily: theme.fontFamily }}>
      {FAILURE_LINES[failure]}
    </Text>
  );
}

export function SectionLabel({ theme, children }: { theme: ResolvedTheme; children: string }) {
  return <Text style={[styles.section, { color: theme.colors.muted, fontFamily: theme.fontFamily }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 20, paddingBottom: 8 },
  title: { fontSize: 20, fontWeight: "600" },
  body: { padding: 20, paddingTop: 8 },
  field: { minHeight: 96, borderWidth: StyleSheet.hairlineWidth, padding: 12, fontSize: 16, textAlignVertical: "top" },
  primary: { paddingVertical: 14, alignItems: "center" },
  primaryLabel: { fontSize: 16, fontWeight: "600" },
  section: { fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
});
