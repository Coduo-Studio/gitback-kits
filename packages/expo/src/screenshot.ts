import { captureScreen } from "react-native-view-shot";

export async function captureScreenshot(): Promise<string | null> {
  try {
    return await captureScreen({ format: "png" });
  } catch {
    return null;
  }
}

export async function screenshotBlob(uri: string): Promise<Blob> {
  const response = await fetch(uri);
  return response.blob();
}
