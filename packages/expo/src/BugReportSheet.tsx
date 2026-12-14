import type { GitbackClient } from "@gitback/core";
import { nativeApplicationVersion } from "expo-application";
import { useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { failureOf, failureOfStatus, type FailureKind } from "./failures";
import { BoardLink } from "./BoardLink";
import { screenshotBlob } from "./screenshot";
import type { ResolvedTheme } from "./theme";
import { FailureLine, Field, PrimaryButton, SectionLabel, Sheet } from "./ui";

export const UNKNOWN_APP_VERSION = "unknown";

export const appVersion = () => nativeApplicationVersion ?? UNKNOWN_APP_VERSION;
export const osName = () => `${Platform.OS} ${Platform.Version}`;

async function readScreenshot(uri: string | null): Promise<{ screenshot?: Blob } | null> {
  if (!uri) return {};
  try {
    return { screenshot: await screenshotBlob(uri) };
  } catch {
    return null;
  }
}

export function BugReportSheet({
  client,
  theme,
  screenshotUri: capturedUri,
  onClose,
}: {
  client: GitbackClient;
  theme: ResolvedTheme;
  screenshotUri: string | null;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [screenshotUri, setScreenshotUri] = useState(capturedUri);
  const [failure, setFailure] = useState<FailureKind | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ link?: string } | null>(null);

  const send = async () => {
    setFailure(null);
    setSending(true);
    const attachment = await readScreenshot(screenshotUri);
    if (!attachment) {
      setSending(false);
      setFailure("screenshot-unreadable");
      return;
    }
    const result = await client.bugs({ text: text.trim(), appVersion: appVersion(), os: osName(), ...attachment });
    setSending(false);
    if (!result.ok) {
      setFailure(failureOf(result.error));
      return;
    }
    const held = failureOfStatus(result.data.status);
    if (held) {
      setFailure(held);
      return;
    }
    setSent({ link: result.data.link });
  };

  const { colors, fontFamily, radius } = theme;

  if (sent) {
    return (
      <Sheet title="Report a bug" theme={theme} onClose={onClose}>
        <Text style={{ color: colors.text, fontFamily, fontSize: 16 }}>Thanks. Your bug report is sent.</Text>
        <BoardLink theme={theme} link={sent.link} />
        <PrimaryButton theme={theme} label="Done" disabled={false} onPress={onClose} />
      </Sheet>
    );
  }

  return (
    <Sheet title="Report a bug" theme={theme} onClose={onClose}>
      {screenshotUri ? (
        <View style={styles.screenshotRow}>
          <Image
            accessibilityLabel="Screenshot"
            source={{ uri: screenshotUri }}
            resizeMode="contain"
            style={[styles.screenshot, { borderRadius: radius, borderColor: colors.muted }]}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Remove screenshot" onPress={() => setScreenshotUri(null)} hitSlop={8}>
            <Text style={{ color: colors.accent, fontFamily }}>Remove screenshot</Text>
          </Pressable>
        </View>
      ) : null}
      <SectionLabel theme={theme}>{`App ${appVersion()} · ${osName()}`}</SectionLabel>
      <Field theme={theme} label="What went wrong" value={text} onChangeText={setText} placeholder="What happened, and what did you expect?" />
      <FailureLine theme={theme} failure={failure} />
      <PrimaryButton theme={theme} label="Send" disabled={sending || text.trim().length === 0} onPress={() => void send()} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screenshotRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  screenshot: { width: 96, height: 192, borderWidth: StyleSheet.hairlineWidth },
});
