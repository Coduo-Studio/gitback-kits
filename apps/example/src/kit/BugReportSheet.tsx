import type { GitbackClient } from "@gitback/core";
import { nativeApplicationVersion } from "expo-application";
import { useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { BoardLink } from "./BoardLink";
import { failureOf, failureOfStatus, type FailureKind } from "./failures";
import { screenshotBlob } from "./screenshot";
import type { ResolvedTheme } from "./theme";
import { Action, Dialog, FailedStep, Field, Footer, HeldStep, Well } from "./ui";

export const UNKNOWN_APP_VERSION = "unknown";
export const BUG_TITLE = "What went wrong?";
export const BUG_SENT_TITLE = "Bug report sent";
export const BUG_TEXT_MAX_LENGTH = 5000;

const THUMBNAIL_WIDTH = 60;
const THUMBNAIL_HEIGHT = 130;
const SHORT_SCREEN_THUMBNAIL_HEIGHT = 64;
const SHORT_SCREEN_MAX_HEIGHT = 700;
const REMOVE_SIZE = 22;
const BUG_FIELD_MIN_HEIGHT = 96;

export const appVersion = () => nativeApplicationVersion ?? UNKNOWN_APP_VERSION;
export const osName = () => `${Platform.OS} ${Platform.Version}`;

type Step = { kind: "write" } | { kind: "failed"; failure: FailureKind } | { kind: "sent"; link?: string } | { kind: "held" };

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
  const [step, setStep] = useState<Step>({ kind: "write" });
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    const attachment = await readScreenshot(screenshotUri);
    if (!attachment) {
      setSending(false);
      setStep({ kind: "failed", failure: "screenshot-unreadable" });
      return;
    }
    const result = await client.bugs({ text: text.trim(), appVersion: appVersion(), os: osName(), ...attachment });
    setSending(false);
    if (!result.ok) {
      setStep({ kind: "failed", failure: failureOf(result.error) });
      return;
    }
    const statusFailure = failureOfStatus(result.data.status);
    if (statusFailure === "held-for-review") setStep({ kind: "held" });
    else if (statusFailure) setStep({ kind: "failed", failure: statusFailure });
    else setStep({ kind: "sent", link: result.data.link });
  };

  return (
    <Dialog theme={theme} onClose={onClose}>
      {step.kind === "write" ? (
        <>
          <Well theme={theme} title={BUG_TITLE} onClose={onClose}>
            <Field theme={theme} label="What went wrong" value={text} onChangeText={setText} maxLength={BUG_TEXT_MAX_LENGTH} minHeight={BUG_FIELD_MIN_HEIGHT} />
            {screenshotUri ? <Thumbnail theme={theme} uri={screenshotUri} onRemove={() => setScreenshotUri(null)} /> : null}
          </Well>
          <Footer>
            <Action theme={theme} tone="cancel" label="Cancel" onPress={onClose} />
            <Action theme={theme} tone="submit" label="Send" disabled={sending || text.trim().length === 0} onPress={() => void send()} />
          </Footer>
        </>
      ) : null}
      {step.kind === "failed" ? (
        <FailedStep
          theme={theme}
          failure={step.failure}
          busy={sending}
          onClose={onClose}
          onBack={() => setStep({ kind: "write" })}
          onRetry={() => void send()}
        />
      ) : null}
      {step.kind === "sent" ? (
        <>
          <Well theme={theme} title={BUG_SENT_TITLE}>
            <BoardLink theme={theme} link={step.link} />
          </Well>
          <Footer>
            <Action theme={theme} tone="submit" label="Done" onPress={onClose} />
          </Footer>
        </>
      ) : null}
      {step.kind === "held" ? <HeldStep theme={theme} onClose={onClose} /> : null}
    </Dialog>
  );
}

function Thumbnail({ theme, uri, onRemove }: { theme: ResolvedTheme; uri: string; onRemove: () => void }) {
  const { colors } = theme;
  const height = useWindowDimensions().height <= SHORT_SCREEN_MAX_HEIGHT ? SHORT_SCREEN_THUMBNAIL_HEIGHT : THUMBNAIL_HEIGHT;
  return (
    <View style={styles.thumbnail}>
      <Image accessibilityLabel="Screenshot" source={{ uri }} resizeMode="cover" style={[styles.image, { height, borderColor: colors.muted }]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove screenshot"
        onPress={onRemove}
        hitSlop={13}
        style={[styles.remove, { backgroundColor: colors.text, borderColor: colors.background }]}
      >
        <Text style={[styles.removeGlyph, { color: colors.background }]}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  thumbnail: { alignSelf: "flex-start", paddingTop: REMOVE_SIZE / 2, paddingRight: REMOVE_SIZE / 2 },
  image: { aspectRatio: THUMBNAIL_WIDTH / THUMBNAIL_HEIGHT, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  remove: {
    position: "absolute",
    top: 0,
    right: 0,
    width: REMOVE_SIZE,
    height: REMOVE_SIZE,
    borderRadius: REMOVE_SIZE / 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  removeGlyph: { fontSize: 10, fontWeight: "700" },
});
