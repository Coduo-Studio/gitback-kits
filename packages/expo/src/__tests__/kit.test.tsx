import { createGitbackClient, INSTALL_ID_STORAGE_KEY, USER_ID_STORAGE_KEY } from "@gitback/core";
import { fireEvent, render, renderHook, screen, within } from "@testing-library/react-native";
import { randomUUID } from "expo-crypto";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import { useColorScheme } from "react-native";
import { GitbackProvider, useGitback } from "..";
import { secureStoreStorage } from "../storage";
import { FAILURE_LINES, failureOf } from "../failures";
import { FEEDBACK_TITLE } from "../FeedbackSheet";
import { SYSTEM_COLORS } from "../theme";
import { PRIMARY_BUTTON_TEST_ID } from "../ui";
import { openBugReport, openFeedback } from "../../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn(async () => "file:///tmp/screen.png") }));
jest.mock("expo-crypto", () => ({ randomUUID: jest.fn(() => "uuid-from-expo-crypto") }));
jest.mock("expo-secure-store", () => {
  const values = new Map<string, string>();
  return {
    values,
    getItemAsync: jest.fn(async (key: string) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
  };
});
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({ __esModule: true, default: jest.fn(() => "light") }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useColorScheme).mockReturnValue("light");
});

const brand = { colors: { background: "#fdf6e3", text: "#073642", accent: "#d33682", muted: "#93a1a1" }, fontFamily: "Inter-Medium", radius: 4 };

function expectBrandOnPrimaryButton() {
  const primary = screen.getByTestId(PRIMARY_BUTTON_TEST_ID);
  expect(primary).toHaveStyle({ backgroundColor: "#d33682", borderRadius: 4 });
  expect(within(primary).getByText("Send")).toHaveStyle({ fontFamily: "Inter-Medium", color: "#fdf6e3" });
}

test("KIT-03 the Feedback sheet takes my app's theme on its primary button", async () => {
  await openFeedback(brand);
  await fireEvent.changeText(screen.getByLabelText("Your feedback"), "Dark mode");
  expectBrandOnPrimaryButton();
});

test("KIT-03 the Report a bug sheet takes my app's theme on its primary button", async () => {
  await openBugReport(brand);
  await fireEvent.changeText(screen.getByLabelText("What went wrong"), "Crash on launch");
  expectBrandOnPrimaryButton();
});

test("KIT-03 an empty dialog's Send drops the fill instead of dimming it", async () => {
  await openFeedback(brand);
  const primary = screen.getByTestId(PRIMARY_BUTTON_TEST_ID);
  expect(primary).not.toHaveStyle({ backgroundColor: "#d33682" });
  expect(primary).not.toHaveStyle({ opacity: 0.5 });
  expect(within(primary).getByText("Send")).not.toHaveStyle({ opacity: 0.5 });
});

test("KIT-03 missing theme values follow the system colour scheme", async () => {
  jest.mocked(useColorScheme).mockReturnValue("dark");
  await openFeedback({ colors: { accent: "#d33682" } });
  await fireEvent.changeText(screen.getByLabelText("Your feedback"), "Dark mode");

  expect(screen.getByTestId(PRIMARY_BUTTON_TEST_ID)).toHaveStyle({ backgroundColor: "#d33682" });
  expect(screen.getByRole("header", { name: FEEDBACK_TITLE })).toHaveStyle({ color: SYSTEM_COLORS.dark.text });
});

test("the provider builds one core client with my key, base URL and the secure store", async () => {
  await openFeedback();

  expect(createGitbackClient).toHaveBeenCalledTimes(1);
  expect(createGitbackClient).toHaveBeenCalledWith({ key: "pk_test", baseUrl: "https://board.gitback.test", storage: secureStoreStorage });
});

test("identify through useGitback stores the user id through the core client", async () => {
  const identify = jest.fn(async () => undefined);
  jest.mocked(createGitbackClient).mockReturnValue({ identify } as unknown as ReturnType<typeof createGitbackClient>);
  const { result } = await renderHook(() => useGitback(), {
    wrapper: ({ children }) => <GitbackProvider publishableKey="pk_test">{children}</GitbackProvider>,
  });

  await result.current.identify("user-7");
  expect(identify).toHaveBeenCalledWith("user-7");
});

test("a Roadmap that is off says the Roadmap is off, not Feedback", () => {
  expect(FAILURE_LINES[failureOf({ kind: "roadmap-off" })]).toBe("The Roadmap is turned off on this Board.");
});

test("useGitback outside a GitbackProvider throws", async () => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  function Orphan() {
    useGitback();
    return null;
  }
  await expect(render(<Orphan />)).rejects.toThrow("useGitback needs a GitbackProvider above it");
});

test("the secure store makes the install id once with expo-crypto and keeps other keys as they are", async () => {
  expect(await secureStoreStorage.get(INSTALL_ID_STORAGE_KEY)).toBe("uuid-from-expo-crypto");
  expect(await secureStoreStorage.get(INSTALL_ID_STORAGE_KEY)).toBe("uuid-from-expo-crypto");
  expect(randomUUID).toHaveBeenCalledTimes(1);
  expect(setItemAsync).toHaveBeenCalledWith(INSTALL_ID_STORAGE_KEY, "uuid-from-expo-crypto");

  expect(await secureStoreStorage.get(USER_ID_STORAGE_KEY)).toBeNull();
  await secureStoreStorage.set(USER_ID_STORAGE_KEY, "user-7");
  expect(await getItemAsync(USER_ID_STORAGE_KEY)).toBe("user-7");
});
