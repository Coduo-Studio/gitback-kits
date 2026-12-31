import type { GitbackClient } from "@gitback/core";
import { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useGitbackClient } from "../context";
import { useTheme } from "./theme";

const MARK_SIZE = 14;
const MARK_GAP = 1.5;
const HALF = (MARK_SIZE - MARK_GAP) / 2;

function GitbackMark({ color }: { color: string }) {
  return (
    <View style={styles.mark} accessible={false}>
      <View style={[styles.left, { backgroundColor: color }]} />
      <View style={styles.right}>
        <View style={[styles.topRight, { backgroundColor: color }]} />
        <View style={[styles.bottomRight, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

const badgeHrefs = new WeakMap<GitbackClient, Promise<string | null>>();

function badgeHrefOf(client: GitbackClient): Promise<string | null> {
  const cached = badgeHrefs.get(client);
  if (cached) return cached;
  const forget = () => {
    badgeHrefs.delete(client);
    return null;
  };
  const href = client.badge().then((result) => {
    if (!result.ok) return forget();
    const { href: answer } = result.data;
    return typeof answer === "string" && answer.startsWith("https://") ? answer : null;
  }, forget);
  badgeHrefs.set(client, href);
  return href;
}

function useBadgeHref(): string | null {
  const client = useGitbackClient();
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    void badgeHrefOf(client).then((answer) => {
      if (current) setHref(answer);
    });
    return () => {
      current = false;
    };
  }, [client]);
  return href;
}

export function PoweredByGitback() {
  const { colors, fontFamily } = useTheme();
  const href = useBadgeHref();
  if (!href) return null;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Powered by Gitback.us" onPress={() => void Linking.openURL(href).catch(() => undefined)} style={styles.row}>
      <Text style={[styles.label, { color: colors.muted, fontFamily }]}>Powered by</Text>
      <GitbackMark color={colors.text} />
      <Text style={[styles.label, styles.name, { color: colors.text, fontFamily }]}>Gitback.us</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 5, minHeight: 32, marginTop: 6, marginHorizontal: 18 },
  label: { fontSize: 13, lineHeight: 16 },
  name: { fontWeight: "600" },
  mark: { flexDirection: "row", gap: MARK_GAP, width: MARK_SIZE, height: MARK_SIZE },
  left: { width: HALF, height: MARK_SIZE, borderTopLeftRadius: HALF, borderBottomLeftRadius: HALF },
  right: { width: HALF, gap: MARK_GAP },
  topRight: { width: HALF, height: HALF, borderTopRightRadius: HALF },
  bottomRight: { width: HALF, height: HALF, borderRadius: 1.5 },
});
