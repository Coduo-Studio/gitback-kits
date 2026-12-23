import type { ComponentRef, ReactNode, Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { Tint, TINT } from "./controls";
import { innerRadius, useTheme, wellRadius } from "./theme";

const DETAILS_LINE_HEIGHT = 21;
const DETAILS_MIN_LINES = 2;
const DETAILS_MAX_LINES = 5;

export type FieldHandle = ComponentRef<typeof TextInput>;

type FieldProps = Pick<TextInputProps, "value" | "onChangeText" | "maxLength" | "editable" | "placeholder"> & { ref?: Ref<FieldHandle> };

function useInputLook(editable = true) {
  const { colors, fontFamily } = useTheme();
  return {
    placeholderTextColor: colors.muted,
    selectionColor: colors.accent,
    cursorColor: colors.accent,
    style: { color: editable ? colors.text : colors.muted, fontFamily },
  };
}

export function TitleField({ onSubmit, ...field }: FieldProps & { onSubmit: () => void }) {
  const { style, ...look } = useInputLook(field.editable);
  return (
    <TextInput
      {...look}
      {...field}
      accessibilityLabel="Title"
      multiline
      autoFocus
      returnKeyType="next"
      submitBehavior="submit"
      onSubmitEditing={onSubmit}
      style={[styles.input, styles.title, style]}
    />
  );
}

export function ComposerField({ isMessage, onSubmit, ...field }: FieldProps & { isMessage: boolean; autoFocus: boolean; onSubmit: () => void }) {
  const { style, ...look } = useInputLook(field.editable);
  return (
    <TextInput
      {...look}
      {...field}
      accessibilityLabel={isMessage ? "Message" : "Title"}
      multiline
      returnKeyType={isMessage ? "default" : "next"}
      submitBehavior={isMessage ? "newline" : "submit"}
      onSubmitEditing={isMessage ? undefined : onSubmit}
      style={[styles.input, styles.title, styles.composerTitle, style]}
    />
  );
}

export function DetailsField({ inComposer = false, ...field }: FieldProps & { inComposer?: boolean }) {
  const { style, ...look } = useInputLook(field.editable);
  return <TextInput {...look} {...field} accessibilityLabel="Details" multiline textAlignVertical="top" style={[styles.input, styles.details, inComposer && styles.composerDetails, style]} />;
}

export function MessageField(field: FieldProps) {
  const { style, ...look } = useInputLook(field.editable);
  return <TextInput {...look} {...field} accessibilityLabel="Message" multiline autoFocus textAlignVertical="top" style={[styles.input, styles.message, style]} />;
}

type EmailFieldProps = FieldProps & { placeholder: string; onSubmit?: () => void };

function EmailInput({ onSubmit, ...field }: EmailFieldProps) {
  const { style, ...look } = useInputLook(field.editable);
  return (
    <TextInput
      {...look}
      {...field}
      accessibilityLabel={field.placeholder}
      keyboardType="email-address"
      textContentType="emailAddress"
      autoComplete="email"
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="done"
      onSubmitEditing={onSubmit}
      style={[styles.input, styles.email, style]}
    />
  );
}

export function EmailField({ children, ...field }: EmailFieldProps & { children?: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.emailBox, children ? styles.emailWithButton : styles.emailAlone]}>
      <Tint opacity={TINT.quiet} radius={innerRadius(theme)} />
      <EmailInput {...field} />
      {children}
    </View>
  );
}

export function EmailCard(field: EmailFieldProps) {
  const theme = useTheme();
  return (
    <View style={[styles.emailCard, { backgroundColor: theme.colors.background, borderRadius: wellRadius(theme) }]}>
      <EmailInput {...field} />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { padding: 0, includeFontPadding: false },
  title: { flexShrink: 1, minHeight: 24, marginTop: 14, fontSize: 17, lineHeight: 24, fontWeight: "500" },
  composerTitle: { marginTop: 0 },
  details: {
    flexShrink: 1,
    minHeight: DETAILS_MIN_LINES * DETAILS_LINE_HEIGHT,
    maxHeight: DETAILS_MAX_LINES * DETAILS_LINE_HEIGHT,
    marginTop: 6,
    fontSize: 15,
    lineHeight: DETAILS_LINE_HEIGHT,
  },
  composerDetails: { minHeight: DETAILS_LINE_HEIGHT, marginTop: 4 },
  message: { flexShrink: 1, minHeight: 72, marginTop: 14, fontSize: 17, lineHeight: 24 },
  emailBox: { flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingLeft: 14 },
  emailWithButton: { marginTop: 16, paddingRight: 6 },
  emailAlone: { marginTop: 12, paddingRight: 14 },
  emailCard: { flexDirection: "row", alignItems: "center", height: 60, paddingHorizontal: 20 },
  email: { flex: 1, height: 44, fontSize: 17 },
});
