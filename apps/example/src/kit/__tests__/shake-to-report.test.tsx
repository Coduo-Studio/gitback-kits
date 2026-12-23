import { createGitbackClient } from "@gitback/core";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Accelerometer, type AccelerometerMeasurement } from "expo-sensors";
import { Text } from "react-native";
import { FeedbackButton, GitbackProvider, type GitbackAction, type ShowBugScreen } from "..";
import { useShakeToReport } from "../shake";
import { modalToClose } from "../test/acts";
import { createFakeClient } from "../test/fake-client";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn(async () => "file:///tmp/screen.jpg") }));
jest.mock("expo-sensors", () => {
  const listeners = new Set<(mockMeasurement: { x: number; y: number; z: number; timestamp: number }) => void>();
  return {
    listeners,
    Accelerometer: {
      setUpdateInterval: jest.fn(),
      addListener: jest.fn((listener: (mockMeasurement: { x: number; y: number; z: number; timestamp: number }) => void) => {
        listeners.add(listener);
        return { remove: () => listeners.delete(listener) };
      }),
    },
  };
});

const { listeners } = jest.requireMock<{ listeners: Set<(measurement: AccelerometerMeasurement) => void> }>("expo-sensors");
const globals = globalThis as unknown as { __DEV__: boolean };

const AT_REST = { x: 0, y: 0, z: -1 };
const JOLT = { x: 2.4, y: 1.6, z: -1 };

async function sample(motion: { x: number; y: number; z: number }, timestamp: number) {
  await act(async () => {
    for (const listener of listeners) listener({ ...motion, timestamp });
  });
}

async function shake(startsAt: number) {
  await sample(JOLT, startsAt);
  await sample({ x: -2.6, y: -1.2, z: -1 }, startsAt + 0.1);
  await sample(JOLT, startsAt + 0.2);
  await sample(AT_REST, startsAt + 0.3);
}

function Screen({ shakeToReport, showBugScreen }: { shakeToReport?: boolean; showBugScreen?: ShowBugScreen }) {
  useShakeToReport(shakeToReport, showBugScreen);
  return <Text>My app</Text>;
}

async function renderApp(shakeToReport?: boolean, actions?: readonly GitbackAction[]) {
  jest.mocked(createGitbackClient).mockReturnValue(createFakeClient().client);
  return render(
    <GitbackProvider publishableKey="pk_test" actions={actions}>
      <Screen shakeToReport={shakeToReport} />
    </GitbackProvider>,
  );
}

const reportABugShown = () => screen.queryByRole("header", { name: "Report a bug" }) !== null;

beforeEach(() => {
  jest.clearAllMocks();
  listeners.clear();
  globals.__DEV__ = false;
});

afterAll(() => {
  globals.__DEV__ = true;
});

test("SHAKE-01 a shake opens Report a bug with the captured screenshot when the app turns shake to report on", async () => {
  await renderApp(true);

  await shake(10);

  expect(await screen.findByRole("header", { name: "Report a bug" })).toBeOnTheScreen();
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: "file:///tmp/screen.jpg" });
});

test("SHAKE-01 one shake opens Report a bug once, and a later shake opens it again", async () => {
  const { captureScreen } = jest.requireMock<{ captureScreen: jest.Mock }>("react-native-view-shot");
  await renderApp(true);

  await shake(10);
  expect(captureScreen).toHaveBeenCalledTimes(1);
  await fireEvent.press(await screen.findByRole("button", { name: "Cancel" }));
  await modalToClose();

  await shake(20);
  expect(captureScreen).toHaveBeenCalledTimes(2);
});

test("SHAKE-01 shake to report is off by default", async () => {
  await renderApp();

  await shake(10);

  expect(Accelerometer.addListener).not.toHaveBeenCalled();
  expect(reportABugShown()).toBe(false);
});

test("SHAKE-01 a shake does nothing in a dev build, where it opens Expo's dev menu", async () => {
  globals.__DEV__ = true;
  await renderApp(true);

  await shake(10);

  expect(Accelerometer.addListener).not.toHaveBeenCalled();
  expect(reportABugShown()).toBe(false);
});

test("SHAKE-01 turning shake to report off stops listening", async () => {
  const app = await renderApp(true);
  expect(listeners.size).toBe(1);

  await app.rerender(
    <GitbackProvider publishableKey="pk_test">
      <Screen shakeToReport={false} />
    </GitbackProvider>,
  );
  await shake(10);

  expect(listeners.size).toBe(0);
  expect(reportABugShown()).toBe(false);
});

test("SHAKE-01 tilting the phone at rest does not open Report a bug", async () => {
  await renderApp(true);

  await sample({ x: 1, y: 0, z: 0 }, 10);
  await sample({ x: 0, y: 1, z: 0 }, 10.5);

  expect(reportABugShown()).toBe(false);
});

test("SHAKE-01 a shake while Report a bug is open keeps the modal and what I typed", async () => {
  const { captureScreen } = jest.requireMock<{ captureScreen: jest.Mock }>("react-native-view-shot");
  await renderApp(true);
  await shake(10);
  await fireEvent.changeText(await screen.findByLabelText("Title"), "Crash on launch");

  await shake(20);

  expect(captureScreen).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Title")).toHaveDisplayValue("Crash on launch");
});

test("KIT-06 shake does not listen when Report a bug is left out of my config", async () => {
  await renderApp(true, ["feedback", "request", "support"]);

  expect(listeners.size).toBe(0);
});

test("SCREEN-09 a shake hands my screen the captured screenshot instead of opening the modal, but not while a modal is open", async () => {
  const showBugScreen = jest.fn();
  jest.mocked(createGitbackClient).mockReturnValue(createFakeClient().client);
  await render(
    <GitbackProvider publishableKey="pk_test">
      <Screen shakeToReport showBugScreen={showBugScreen} />
      <FeedbackButton />
    </GitbackProvider>,
  );
  await shake(10);
  expect(showBugScreen.mock.calls).toEqual([[{ uri: "file:///tmp/screen.jpg", type: "image/jpeg" }]]);
  expect(reportABugShown()).toBe(false);

  await fireEvent.press(screen.getByRole("button", { name: "Send feedback" }));
  await shake(20);
  expect(showBugScreen).toHaveBeenCalledTimes(1);
});
