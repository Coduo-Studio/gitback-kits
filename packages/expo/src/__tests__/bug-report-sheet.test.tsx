import { fireEvent, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import { captureScreen } from "react-native-view-shot";
import { FAILURE_LINES } from "../failures";
import { openBugReport } from "../../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
jest.mock("expo-application", () => ({ nativeApplicationVersion: "2.4.0" }));

const SCREENSHOT_URI = "file:///tmp/screen.png";
const screenshot = new Blob(["png bytes"], { type: "image/png" });

beforeEach(() => {
  jest.mocked(captureScreen).mockResolvedValue(SCREENSHOT_URI);
  globalThis.fetch = jest.fn(async () => ({ blob: async () => screenshot }) as Response);
});

const describeBug = (text: string) => fireEvent.changeText(screen.getByLabelText("What went wrong"), text);

test("BUG-01 I send a bug and it carries the screenshot taken before the sheet opened, the app version and the OS", async () => {
  const sheetShownAtCapture: boolean[] = [];
  jest.mocked(captureScreen).mockImplementation(async () => {
    sheetShownAtCapture.push(screen.queryByText("What went wrong") !== null || screen.queryByLabelText("What went wrong") !== null);
    return SCREENSHOT_URI;
  });
  const { board, user } = await openBugReport();

  expect(sheetShownAtCapture).toEqual([false]);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: SCREENSHOT_URI });
  expect(screen.getByText(`App 2.4.0 · ${Platform.OS} ${Platform.Version}`)).toBeOnTheScreen();

  await describeBug("The checkout button does nothing");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText("Thanks. Your bug report is sent.")).toBeOnTheScreen();
  expect(globalThis.fetch).toHaveBeenCalledWith(SCREENSHOT_URI);
  expect(board.bugs).toEqual([
    { text: "The checkout button does nothing", appVersion: "2.4.0", os: `${Platform.OS} ${Platform.Version}`, screenshot },
  ]);
});

test("KIT-02 I remove the screenshot and the bug is sent without it", async () => {
  const { board, user } = await openBugReport();
  await user.press(screen.getByRole("button", { name: "Remove screenshot" }));

  expect(screen.queryByLabelText("Screenshot")).toBeNull();
  await describeBug("The checkout button does nothing");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText("Thanks. Your bug report is sent.")).toBeOnTheScreen();
  expect(board.bugs).toHaveLength(1);
  expect(board.bugs[0]).not.toHaveProperty("screenshot");
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("the Report a bug sheet still opens without a screenshot when the capture fails", async () => {
  jest.mocked(captureScreen).mockRejectedValue(new Error("no window"));
  await openBugReport();

  expect(screen.queryByLabelText("Screenshot")).toBeNull();
  expect(screen.queryByRole("button", { name: "Remove screenshot" })).toBeNull();
});

const bugFailures = [
  ["rate limited", { kind: "capped", status: 429, message: "cap" }, FAILURE_LINES["rate-limited"]],
  ["Board unavailable", { kind: "unauthorized", status: 401, message: "Unknown key" }, FAILURE_LINES["board-unavailable"]],
  ["network", { kind: "network", status: null, message: "TypeError: Network request failed" }, FAILURE_LINES.network],
  ["the image is too large", { kind: "too-large", status: 413, message: "Screenshot is over 5 MB" }, FAILURE_LINES["image-rejected"]],
  ["the image is not a PNG or JPEG", { kind: "unsupported-type", status: 415, message: "Not a PNG" }, FAILURE_LINES["image-rejected"]],
] as const;

test.each(bugFailures)("sending a bug when %s shows one line and keeps the text", async (_name, failure, line) => {
  const { board, user } = await openBugReport();
  board.failures.set("bugs", failure);
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(line)).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByLabelText("What went wrong")).toHaveDisplayValue("Crash on launch");
});

test("held for review on a bug shows one line and keeps the text", async () => {
  const { board, user } = await openBugReport();
  board.nextStatus = "held";
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(FAILURE_LINES["held-for-review"])).toBeOnTheScreen();
  expect(screen.getByLabelText("What went wrong")).toHaveDisplayValue("Crash on launch");
});

test("BUG-01 sending a bug to a Board that is no longer claimed shows the Board isn't available line and keeps the text", async () => {
  const { board, user } = await openBugReport();
  board.failures.set("bugs", { kind: "unclaimed", status: 403, message: "Board is no longer claimed" });
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(FAILURE_LINES["board-unavailable"])).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByLabelText("What went wrong")).toHaveDisplayValue("Crash on launch");
  expect(board.bugs).toEqual([]);
});

test("BUG-01 sending a bug when Gitback answers with an error it does not document shows the server line and keeps the text", async () => {
  const { board, user } = await openBugReport();
  board.failures.set("bugs", { kind: "server", status: 500, message: "Internal Server Error" });
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText("Gitback had a problem. Try again in a little while.")).toBeOnTheScreen();
  expect(screen.queryByText(FAILURE_LINES.network)).toBeNull();
  expect(screen.getByLabelText("What went wrong")).toHaveDisplayValue("Crash on launch");
});
