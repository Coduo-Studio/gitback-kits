import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { ImageManipulator, type ImageManipulatorContext } from "expo-image-manipulator";
import { launchImageLibraryAsync } from "expo-image-picker";
import { MODAL_TEST_ID } from "../Look/Shell";
import type { openFeedback } from "./render-kit";

export type Kit = Awaited<ReturnType<typeof openFeedback>>;

export const CAPTURED_URI = "file:///tmp/screen.jpg";
const PICKED_URI = "file:///tmp/picked";
export const PHOTO_URI = "file:///tmp/photo.jpg";
const FILES: Record<string, string> = { [CAPTURED_URI]: "screen bytes", [PICKED_URI]: "full-size bytes with a location", [PHOTO_URI]: "jpeg bytes" };

export function serveScreenshotFiles() {
  const saveAsync = jest.fn(async () => ({ uri: PHOTO_URI }));
  jest.mocked(ImageManipulator.manipulate).mockReturnValue({ renderAsync: async () => ({ saveAsync }) } as unknown as ImageManipulatorContext);
  globalThis.fetch = jest.fn(async (uri: RequestInfo | URL) => ({ blob: async () => new Blob([FILES[String(uri)] ?? ""]) }) as Response);
  return { saveAsync };
}

export const typeTitle = (text: string) => fireEvent.changeText(screen.getByLabelText("Title"), text);
export const typeDetails = (text: string) => fireEvent.changeText(screen.getByLabelText("Details"), text);
export const press = (user: Kit["user"], name: string) => user.press(screen.getByRole("button", { name }));

export const pressAndroidBack = () => fireEvent(screen.getByTestId(MODAL_TEST_ID), "requestClose");
export const tapOutside = () => fireEvent.press(screen.getByLabelText("Dismiss", { includeHiddenElements: true }));
export const modalToClose = () => waitFor(() => expect(screen.queryByTestId(MODAL_TEST_ID)).toBeNull());

export async function pickPhotoOfType(user: Kit["user"], mimeType: string) {
  jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: PICKED_URI, width: 5712, height: 4284, mimeType }],
  });
  await press(user, "Add screenshot");
}

export async function choosePhoto(user: Kit["user"], mimeType = "image/jpeg") {
  await pickPhotoOfType(user, mimeType);
  await screen.findByLabelText("Screenshot");
}

export const ANSWERED_FAILURES = {
  "over the limit": { kind: "capped", status: 429, message: "A posting cap is spent" },
  offline: { kind: "network", status: null, message: "TypeError: Network request failed" },
  "an unnamed server failure": { kind: "server", status: 500, message: "Internal Server Error" },
  "a Board that is no longer claimed": { kind: "unclaimed", status: 403, message: "Board is no longer claimed" },
  "a screenshot over 5 MB": { kind: "too-large", status: 413, message: "The screenshot is over 5 MB" },
} as const;
