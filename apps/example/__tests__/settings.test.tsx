import { act, render, screen, userEvent } from "@testing-library/react-native";
import { Accelerometer } from "expo-sensors";
import type { ComponentType } from "react";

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

test.each(["Send feedback", "Report a bug"])("the %s row in Settings opens its modal", async (row) => {
  const user = await openSettings();
  await user.press(screen.getByRole("button", { name: row }));

  expect(await screen.findByRole("header", { name: row })).toBeOnTheScreen();
});
