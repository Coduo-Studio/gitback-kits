import { act, fireEvent, screen } from "@testing-library/react-native";
import { DeviceEventEmitter, Dimensions, StyleSheet } from "react-native";
import { DIALOG_TEST_ID } from "../ui";
import { openBugReport, openFeedback } from "../../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn(async () => "file:///tmp/screen.png") }));

const KEYBOARD_TOP = 538;
const STATUS_BAR_BOTTOM = 54;

const moveKeyboard = (event: "keyboardWillShow" | "keyboardWillHide", screenY: number) =>
  act(async () => {
    DeviceEventEmitter.emit(event, { duration: 250, endCoordinates: { screenX: 0, screenY, width: 402, height: 336 } });
  });
const dialogMaxHeight = () => StyleSheet.flatten(screen.getByTestId(DIALOG_TEST_ID).props.style).maxHeight;

test.each([
  ["Feedback", openFeedback, "Your feedback"],
  ["Report a bug", openBugReport, "What went wrong"],
])("the %s sheet stays between the status bar and the keyboard however long the text is", async (_sheet, open, field) => {
  await open();
  await fireEvent.changeText(screen.getByLabelText(field), "line\n".repeat(60));
  await moveKeyboard("keyboardWillShow", KEYBOARD_TOP);

  expect(dialogMaxHeight()).toBeGreaterThan(0);
  expect(dialogMaxHeight()).toBeLessThan(KEYBOARD_TOP - STATUS_BAR_BOTTOM);
});

test("the sheet gets its room back when the keyboard goes away", async () => {
  await openFeedback();
  await moveKeyboard("keyboardWillShow", KEYBOARD_TOP);
  const withKeyboard = dialogMaxHeight();
  await moveKeyboard("keyboardWillHide", Dimensions.get("window").height);

  expect(dialogMaxHeight()).toBeGreaterThan(withKeyboard);
});
