import { BugReportButton, FeedbackButton, GitbackProvider } from "@gitback/expo";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";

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
      <View style={styles.container}>
        <Text style={styles.title}>Gitback kits example</Text>
        <FeedbackButton />
        <BugReportButton />
        <StatusBar style="auto" />
      </View>
    </GitbackProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  title: { fontSize: 20, fontWeight: "600" },
});
