import { act, screen } from "@testing-library/react-native";
import { DeviceEventEmitter, Dimensions, StyleSheet } from "react-native";
import { STAGE_TEST_ID } from "../Look/Shell";
import { openBugReport, openFeedback, openRequest, openSupport } from "../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn(async () => "file:///tmp/screen.png") }));

const WINDOW_HEIGHT = Dimensions.get("window").height;
const KEYBOARD_HEIGHT = 336;
const KEYBOARD_TOP = WINDOW_HEIGHT - KEYBOARD_HEIGHT;

const moveKeyboard = (event: "keyboardWillShow" | "keyboardWillHide", screenY: number) =>
  act(async () => {
    DeviceEventEmitter.emit(event, { duration: 250, easing: "keyboard", endCoordinates: { screenX: 0, screenY, width: 402, height: KEYBOARD_HEIGHT } });
  });
const stage = () => StyleSheet.flatten(screen.getByTestId(STAGE_TEST_ID).props.style);

test.each([
  ["Send feedback", openFeedback],
  ["Report a bug", openBugReport],
  ["Request a feature", openRequest],
  ["Contact support", openSupport],
])("the %s modal sits 16 above the keyboard and never higher than 56 from the top", async (_modal, open) => {
  await open();
  await moveKeyboard("keyboardWillShow", KEYBOARD_TOP);

  expect(stage()).toMatchObject({ justifyContent: "flex-end", paddingBottom: KEYBOARD_HEIGHT + 16, paddingTop: 56 });
});

test("a keyboard that reports no top, as with cross-fade transitions on, is measured by its height", async () => {
  await openFeedback();
  await moveKeyboard("keyboardWillShow", 0);

  expect(stage()).toMatchObject({ paddingBottom: KEYBOARD_HEIGHT + 16 });
});

test("the modal goes back to the centre when the keyboard goes away", async () => {
  await openFeedback();
  await moveKeyboard("keyboardWillShow", KEYBOARD_TOP);
  await moveKeyboard("keyboardWillHide", WINDOW_HEIGHT);

  expect(stage()).toMatchObject({ justifyContent: "center", paddingBottom: 56, paddingTop: 56 });
});
