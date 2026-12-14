import { captureScreen } from "react-native-view-shot";

export async function captureScreenshot(): Promise<string | null> {
  try {
    return await captureScreen({ format: "png" });
  } catch {
    return null;
  }
}

export const SCREENSHOT_TYPE = "image/png";

export async function screenshotBlob(uri: string): Promise<Blob> {
  const contents = await (await fetch(uri)).blob();
  if (contents.size === 0) throw new Error(`Screenshot at ${uri} is empty`);
  return new Blob([contents], { type: SCREENSHOT_TYPE });
}
