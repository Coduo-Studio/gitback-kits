import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, StatusBar as SystemStatusBar, StyleSheet, Text, View } from "react-native";
import { SettingsScreen, usePalette, type ShakeOpens } from "./SettingsScreen";
import { FeedbackSupportScreen, GitbackProvider, type Screenshot } from "./src/kit";
import { useShakeToReport } from "./src/kit/shake";

const GITBACK_KEY = process.env.EXPO_PUBLIC_GITBACK_KEY;
const GITBACK_BASE_URL = process.env.EXPO_PUBLIC_GITBACK_BASE_URL;

const IPHONE_STATUS_BAR_HEIGHT = 54;
const STATUS_BAR_HEIGHT = SystemStatusBar.currentHeight ?? IPHONE_STATUS_BAR_HEIGHT;

type OneScreen = { capturedScreenshot: Screenshot | null };

export default function App() {
  if (!GITBACK_KEY) {
    return (
      <View style={styles.container}>
        <Text>Set EXPO_PUBLIC_GITBACK_KEY to a Board&apos;s publishable key and restart.</Text>
        <StatusBar style="auto" />
      </View>
    );
  }
  return (
    <GitbackProvider publishableKey={GITBACK_KEY} baseUrl={GITBACK_BASE_URL}>
      <Example />
      <StatusBar style="auto" />
    </GitbackProvider>
  );
}

function Example() {
  const [screen, setScreen] = useState<"home" | "settings">("home");
  const [oneScreen, setOneScreen] = useState<OneScreen | null>(null);
  const [shakeOpens, setShakeOpens] = useState<ShakeOpens>(null);
  const openOneScreen = (capturedScreenshot: Screenshot | null) => setOneScreen((current) => current ?? { capturedScreenshot });
  useShakeToReport(shakeOpens !== null, shakeOpens === "one-screen" ? openOneScreen : undefined);

  const palette = usePalette();
  if (oneScreen) {
    return <FeedbackSupportScreen capturedScreenshot={oneScreen.capturedScreenshot} onBack={() => setOneScreen(null)} style={styles.belowStatusBar} />;
  }
  if (screen === "settings") {
    return (
      <SettingsScreen
        onBack={() => setScreen("home")}
        onOpenOneScreen={() => openOneScreen(null)}
        shakeOpens={shakeOpens}
        onShakeOpensChange={setShakeOpens}
      />
    );
  }
  return (
    <View style={[styles.container, { backgroundColor: palette.screen }]}>
      <Text style={[styles.title, { color: palette.text }]}>Gitback kits example</Text>
      <Pressable accessibilityRole="button" onPress={() => setScreen("settings")} style={styles.button}>
        <Text style={styles.buttonLabel}>Settings</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  belowStatusBar: { paddingTop: STATUS_BAR_HEIGHT },
  title: { fontSize: 20, fontWeight: "600" },
  button: { paddingVertical: 12, paddingHorizontal: 16 },
  buttonLabel: { fontSize: 17, color: "#007aff" },
});
