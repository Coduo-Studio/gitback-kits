import { launchImageLibraryAsync, UIImagePickerPreferredAssetRepresentationMode } from "expo-image-picker";
import { Platform } from "react-native";
import { captureScreen } from "react-native-view-shot";

export type Screenshot = { uri: string; type: string };

const JPEG_QUALITY = 0.8;

export async function captureScreenshot(): Promise<Screenshot | null> {
  try {
    return { uri: await captureScreen({ format: "jpg", quality: JPEG_QUALITY }), type: "image/jpeg" };
  } catch {
    return null;
  }
}

const typeOfPickedFile = (mimeType: string | undefined) => {
  if (Platform.OS !== "android") return mimeType;
  return mimeType?.toLowerCase().endsWith("png") ? "image/png" : "image/jpeg";
};

export async function chooseScreenshot(): Promise<Screenshot | null> {
  const picked = await launchImageLibraryAsync({
    mediaTypes: "images",
    quality: JPEG_QUALITY,
    preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  const photo = picked.assets?.[0];
  if (!photo) return null;
  const type = typeOfPickedFile(photo.mimeType);
  if (type !== "image/png" && type !== "image/jpeg") throw new Error(`A ${type} photo is not PNG or JPEG`);
  return { uri: photo.uri, type };
}

export async function screenshotBlob({ uri, type }: Screenshot): Promise<Blob> {
  const contents = await (await fetch(uri)).blob();
  if (contents.size === 0) throw new Error(`Screenshot at ${uri} is empty`);
  return new Blob([contents], { type });
}
