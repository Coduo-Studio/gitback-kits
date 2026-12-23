import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { launchImageLibraryAsync, UIImagePickerPreferredAssetRepresentationMode } from "expo-image-picker";
import { captureScreen } from "react-native-view-shot";

export type Screenshot = { uri: string; type: string };

const JPEG_QUALITY = 0.8;
const LONGEST_SIDE = 2868;

export async function captureScreenshot(): Promise<Screenshot | null> {
  try {
    return { uri: await captureScreen({ format: "jpg", quality: JPEG_QUALITY }), type: "image/jpeg" };
  } catch {
    return null;
  }
}

export async function chooseScreenshot(): Promise<Screenshot | null> {
  const picked = await launchImageLibraryAsync({
    mediaTypes: "images",
    preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  const photo = picked.assets?.[0];
  if (!photo) return null;
  const image = await ImageManipulator.manipulate(photo.uri, { maxWidth: LONGEST_SIDE, maxHeight: LONGEST_SIDE }).renderAsync();
  const { uri } = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return { uri, type: "image/jpeg" };
}

export async function screenshotBlob({ uri, type }: Screenshot): Promise<Blob> {
  const contents = await (await fetch(uri)).blob();
  if (contents.size === 0) throw new Error(`Screenshot at ${uri} is empty`);
  return new Blob([contents], { type });
}
