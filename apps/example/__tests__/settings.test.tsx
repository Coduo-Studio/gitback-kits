import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { Accelerometer } from "expo-sensors";
import type { ComponentType } from "react";
import { SettingsScreen } from "../SettingsScreen";
import { ACTION_TITLES, GITBACK_ACTIONS, GitbackProvider } from "../src/kit";

jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn(async () => "file:///tmp/settings.png") }));
jest.mock("expo-sensors", () => ({ Accelerometer: { setUpdateInterval: jest.fn(), addListener: jest.fn(() => ({ remove: jest.fn() })) } }));

const globals = globalThis as unknown as { __DEV__: boolean };

async function openSettings() {
  process.env.EXPO_PUBLIC_GITBACK_KEY = "pk_test";
  const { default: App } = jest.requireActual<{ default: ComponentType }>("../App");
  await render(<App />);
  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: "Settings" }));
  return user;
}

beforeEach(() => {
  jest.clearAllMocks();
  globals.__DEV__ = false;
});
afterAll(() => {
  globals.__DEV__ = true;
});

test("SHAKE-01 the switch in Settings turns shake to report on, and a shake then opens Report a bug with the screenshot", async () => {
  await openSettings();
  const shakeSwitch = screen.getByRole("switch", { name: "Shake to report a bug" });
  expect(shakeSwitch).toHaveProp("value", false);
  expect(Accelerometer.addListener).not.toHaveBeenCalled();

  await act(async () => shakeSwitch.props.onChange({ nativeEvent: { value: true } }));
  const shake = jest.mocked(Accelerometer.addListener).mock.lastCall?.[0];
  await act(async () => shake?.({ x: 2.4, y: 1.6, z: -1, timestamp: 10 }));

  expect(await screen.findByRole("header", { name: "Report a bug" })).toBeOnTheScreen();
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: "file:///tmp/settings.png" });
});

test("SCREEN-09 the Feedback & Support row in Settings opens the one screen on Bug, and Back returns to Settings", async () => {
  const user = await openSettings();
  await user.press(screen.getByRole("button", { name: "Feedback & Support" }));
  expect(screen.getByRole("header", { name: "Feedback & Support" })).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Bug" })).toBeSelected();
  expect(screen.queryByLabelText("Screenshot")).toBeNull();

  await user.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByRole("header", { name: "Settings" })).toBeOnTheScreen();
});

test("SCREEN-09 a shake opens the one screen on Bug with the captured screenshot, and a later shake there keeps what I typed", async () => {
  await openSettings();
  const shakeSwitch = screen.getByRole("switch", { name: "Shake to report a bug on one screen" });
  await act(async () => shakeSwitch.props.onChange({ nativeEvent: { value: true } }));
  expect(screen.getByRole("switch", { name: "Shake to report a bug" })).toHaveProp("value", false);
  const shake = jest.mocked(Accelerometer.addListener).mock.lastCall?.[0];
  await act(async () => shake?.({ x: 2.4, y: 1.6, z: -1, timestamp: 10 }));

  expect(await screen.findByRole("tab", { name: "Bug" })).toBeSelected();
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: "file:///tmp/settings.png" });
  await fireEvent.changeText(screen.getByLabelText("Title"), "Settings opens twice");
  expect(Accelerometer.addListener).toHaveBeenCalledTimes(1);
  await act(async () => shake?.({ x: 2.4, y: 1.6, z: -1, timestamp: 20 }));
  expect(screen.getByLabelText("Title")).toHaveDisplayValue("Settings opens twice");
});

test.each(["Send feedback", "Report a bug", "Request a feature", "Contact support"])("the %s row in Settings opens its modal", async (row) => {
  const user = await openSettings();
  await user.press(screen.getByRole("button", { name: row }));

  expect(await screen.findByRole("header", { name: row })).toBeOnTheScreen();
});

test.each(GITBACK_ACTIONS)("KIT-06 %s left out of my config has no row in Settings, and the others keep theirs", async (left) => {
  await render(
    <GitbackProvider publishableKey="pk_test" actions={GITBACK_ACTIONS.filter((action) => action !== left)}>
      <SettingsScreen onBack={jest.fn()} onOpenOneScreen={jest.fn()} shakeOpens={null} onShakeOpensChange={jest.fn()} />
    </GitbackProvider>,
  );

  for (const action of GITBACK_ACTIONS) expect(screen.queryAllByRole("button", { name: ACTION_TITLES[action] })).toHaveLength(action === left ? 0 : 1);
  expect(screen.queryAllByRole("switch")).toHaveLength(left === "bug" ? 0 : 2);
});
