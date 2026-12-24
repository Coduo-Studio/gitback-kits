import { createGitbackClient, INSTALL_ID_STORAGE_KEY, USER_ID_STORAGE_KEY } from "@gitback/core";
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react-native";
import { randomUUID } from "expo-crypto";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import { useColorScheme } from "react-native";
import { ACTION_TITLES, GITBACK_ACTIONS, GitbackProvider, useGitback, type GitbackAction } from "..";
import { secureStoreStorage } from "../storage";
import { PRIMARY_BUTTON_TEST_ID } from "../Look/controls";
import { MODAL_TEST_ID } from "../Look/Shell";
import { SYSTEM_COLORS } from "../Look/theme";
import { openBugReport, openFeedback, openRequest, openSupport, renderKit } from "../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn(async () => "file:///tmp/screen.jpg") }));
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

test("KIT-03 the Send feedback modal takes my app's theme on its primary button", async () => {
  await openFeedback(brand);
  await fireEvent.changeText(screen.getByLabelText("Title"), "Dark mode");
  expectBrandOnPrimaryButton();
});

test("KIT-03 the Report a bug modal takes my app's theme on its primary button", async () => {
  await openBugReport(brand);
  await fireEvent.changeText(screen.getByLabelText("Title"), "Crash on launch");
  expectBrandOnPrimaryButton();
});

test.each(["light", "dark"] as const)("KIT-03 my accent, font and corner radius are on Send in Request a feature and Contact support, in %s", async (scheme) => {
  jest.mocked(useColorScheme).mockReturnValue(scheme);
  const theme = { colors: { accent: "#2f6b3f" }, fontFamily: "Georgia", radius: 10 };
  for (const open of [openRequest, openSupport]) {
    await open(theme);
    const send = screen.getByTestId(PRIMARY_BUTTON_TEST_ID);
    expect(send).toHaveStyle({ backgroundColor: "#2f6b3f", borderRadius: 10 });
    expect(within(send).getByText("Send")).toHaveStyle({ fontFamily: "Georgia", color: SYSTEM_COLORS[scheme].background });
    await screen.unmount();
  }
});

test("KIT-03 an empty modal's Send keeps my accent at 35%", async () => {
  await openFeedback(brand);
  expect(screen.getByTestId(PRIMARY_BUTTON_TEST_ID)).toHaveStyle({ backgroundColor: "#d33682", opacity: 0.35 });
});

test("KIT-03 missing theme values follow the system colour scheme", async () => {
  jest.mocked(useColorScheme).mockReturnValue("dark");
  await openFeedback({ colors: { accent: "#d33682" } });
  await fireEvent.changeText(screen.getByLabelText("Title"), "Dark mode");

  expect(screen.getByTestId(PRIMARY_BUTTON_TEST_ID)).toHaveStyle({ backgroundColor: "#d33682" });
  expect(screen.getByRole("header", { name: "Send feedback" })).toHaveStyle({ color: SYSTEM_COLORS.dark.text });
});

const opensOf = (kit: ReturnType<typeof useGitback>): Record<GitbackAction, () => unknown> => ({
  feedback: kit.openFeedback,
  bug: kit.openBugReport,
  request: kit.openFeatureRequest,
  support: kit.openSupport,
});

test.each(GITBACK_ACTIONS)("KIT-06 %s left out of my config has no button and no modal", async (left) => {
  const { client } = await renderKit({ actions: GITBACK_ACTIONS.filter((action) => action !== left) });
  for (const action of GITBACK_ACTIONS) expect(screen.queryAllByRole("button", { name: ACTION_TITLES[action] })).toHaveLength(action === left ? 0 : 1);
  await screen.unmount();

  jest.mocked(createGitbackClient).mockReturnValue(client);
  const { result } = await renderHook(() => useGitback(), {
    wrapper: ({ children }) => (
      <GitbackProvider publishableKey="pk_test" actions={GITBACK_ACTIONS.filter((action) => action !== left)}>
        {children}
      </GitbackProvider>
    ),
  });
  await act(async () => opensOf(result.current)[left]());
  expect(screen.queryByTestId(MODAL_TEST_ID)).toBeNull();

  const [other] = result.current.actions;
  if (!other) throw new Error("no action is left to open");
  await act(async () => opensOf(result.current)[other]());
  expect(screen.getByTestId(MODAL_TEST_ID)).toBeOnTheScreen();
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

test("signOut through useGitback stops sending the user id through the core client", async () => {
  const signOut = jest.fn(async () => undefined);
  jest.mocked(createGitbackClient).mockReturnValue({ signOut } as unknown as ReturnType<typeof createGitbackClient>);
  const { result } = await renderHook(() => useGitback(), {
    wrapper: ({ children }) => <GitbackProvider publishableKey="pk_test">{children}</GitbackProvider>,
  });

  await result.current.signOut();
  expect(signOut).toHaveBeenCalledTimes(1);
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
