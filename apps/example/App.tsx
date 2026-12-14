import { GitbackProvider } from "@gitback/expo";
import { useShakeToReport } from "@gitback/expo/shake";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SettingsScreen, usePalette } from "./SettingsScreen";

const GITBACK_KEY = process.env.EXPO_PUBLIC_GITBACK_KEY;
const GITBACK_BASE_URL = process.env.EXPO_PUBLIC_GITBACK_BASE_URL;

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
  const [shakeToReport, setShakeToReport] = useState(false);
  useShakeToReport(shakeToReport);

  const palette = usePalette();
  if (screen === "settings") {
    return <SettingsScreen onBack={() => setScreen("home")} shakeToReport={shakeToReport} onShakeToReportChange={setShakeToReport} />;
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
  title: { fontSize: 20, fontWeight: "600" },
  button: { paddingVertical: 12, paddingHorizontal: 16 },
  buttonLabel: { fontSize: 17, color: "#007aff" },
});
