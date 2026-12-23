import { launchImageLibraryAsync, UIImagePickerPreferredAssetRepresentationMode } from "expo-image-picker";
import { captureScreen } from "react-native-view-shot";

export type Screenshot = { uri: string; type: string };

const JPEG_QUALITY = 0.8;

export async function captureScreenshot(): Promise<Screenshot | null> {
  try {
    return { uri: await captureScreen({ format: "png" }), type: "image/png" };
  } catch {
    return null;
  }
}

export async function chooseScreenshot(): Promise<Screenshot | null> {
  const picked = await launchImageLibraryAsync({
    mediaTypes: "images",
    quality: JPEG_QUALITY,
    preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  const photo = picked.assets?.[0];
  return photo ? { uri: photo.uri, type: photo.mimeType ?? "image/jpeg" } : null;
}

export async function screenshotBlob({ uri, type }: Screenshot): Promise<Blob> {
  const contents = await (await fetch(uri)).blob();
  if (contents.size === 0) throw new Error(`Screenshot at ${uri} is empty`);
  return new Blob([contents], { type });
}
