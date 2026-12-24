import { isEmail, MAX_EMAIL_LENGTH, type GitbackClient } from "@gitback/core";
import { useState } from "react";
import { Keyboard, Linking, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { ErrorLine, QuietPill } from "./controls";
import { EmailField } from "./fields";
import { Glyph } from "./Glyph";
import { Divider, Well } from "./Shell";
import { useTheme } from "./theme";
import { FAILURE_LINES, type SavedPost } from "../posts";

type PostCardProps = { client: GitbackClient; post: SavedPost; animateNextChange: () => void; errorStyle?: StyleProp<ViewStyle> };

export function PostCard({ client, post, animateNextChange, errorStyle }: PostCardProps) {
  const { colors, fontFamily } = useTheme();
  const [email, setEmail] = useState("");
  const [savedEmail, setSavedEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const typedEmail = email.trim();
  const canSave = !busy && isEmail(typedEmail);
  const link = post.kind === "posted" ? post.link : undefined;

  const change = async (request: () => Promise<{ ok: boolean }>, next: string | null) => {
    Keyboard.dismiss();
    setFailed(false);
    setBusy(true);
    const { ok } = await request();
    animateNextChange();
    setBusy(false);
    setFailed(!ok);
    if (!ok) return;
    setSavedEmail(next);
    setEmail("");
  };
  const save = () => {
    if (canSave) void change(() => client["feedback-email-post"]({ postId: post.id, email: typedEmail }), typedEmail);
  };
  const stop = () => void change(() => client["feedback-email-delete"]({ postId: post.id }), null);

  return (
    <>
      <Well title={post.kind === "held" ? "Held for review" : "Posted"}>
        <Text numberOfLines={3} style={[styles.postTitle, { color: colors.text, fontFamily }]}>{post.title}</Text>
        {link ? (
          <>
            <QuietPill label="View post" role="link" after={<Glyph name="open" size={14} color={colors.text} />} onPress={() => void Linking.openURL(link)} />
            <Divider />
          </>
        ) : null}
        {savedEmail ? (
          <View style={styles.saved}>
            <Text style={[styles.savedLabel, { color: colors.muted, fontFamily }]}>Replies go to</Text>
            <Text style={[styles.savedEmail, { color: colors.text, fontFamily }]}>{savedEmail}</Text>
            <QuietPill label="Stop emails" disabled={busy} onPress={stop} />
          </View>
        ) : (
          <EmailField
            placeholder="Email for replies"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setFailed(false);
            }}
            maxLength={MAX_EMAIL_LENGTH}
            editable={!busy}
            onSubmit={save}
          >
            <Pressable accessibilityRole="button" disabled={!canSave} hitSlop={6} onPress={save} style={styles.save}>
              <Text style={[styles.saveLabel, { color: canSave ? colors.accent : colors.muted, fontFamily, opacity: canSave ? 1 : 0.5 }]}>Save</Text>
            </Pressable>
          </EmailField>
        )}
      </Well>
      {failed ? <ErrorLine style={errorStyle}>{FAILURE_LINES.offline}</ErrorLine> : null}
    </>
  );
}

const NOT_MAILED_LINE = " We couldn't email you a confirmation.";

export function SupportSentCard({ email, mailed }: { email: string; mailed: boolean }) {
  const { colors, fontFamily } = useTheme();
  return (
    <Well title="Message sent">
      <Text style={[styles.reply, { color: colors.text, fontFamily }]}>{`We'll reply to ${email}.${mailed ? "" : NOT_MAILED_LINE}`}</Text>
    </Well>
  );
}

const styles = StyleSheet.create({
  postTitle: { marginTop: 14, fontSize: 17, lineHeight: 24, fontWeight: "500" },
  reply: { marginTop: 14, fontSize: 17, lineHeight: 24 },
  saved: { marginTop: 16 },
  savedLabel: { fontSize: 15, lineHeight: 20 },
  savedEmail: { marginTop: 2, fontSize: 17, lineHeight: 24 },
  save: { height: 32, justifyContent: "center", paddingHorizontal: 10 },
  saveLabel: { fontSize: 16, fontWeight: "600" },
});
