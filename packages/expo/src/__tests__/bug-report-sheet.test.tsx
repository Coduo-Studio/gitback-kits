import { fireEvent, screen } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { captureScreen } from "react-native-view-shot";
import { BUG_SENT_TITLE } from "../BugReportSheet";
import { FAILURE_LINES } from "../failures";
import { itemLink } from "../../test/fake-client";
import { openBugReport } from "../../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
jest.mock("expo-application", () => ({ nativeApplicationVersion: "2.4.0" }));

const SCREENSHOT_URI = "file:///tmp/screen.png";
const screenshot = new Blob(["png bytes"]);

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

  await describeBug("The checkout button does nothing");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(BUG_SENT_TITLE)).toBeOnTheScreen();
  expect(globalThis.fetch).toHaveBeenCalledWith(SCREENSHOT_URI);
  expect(board.bugs).toEqual([
    {
      text: "The checkout button does nothing",
      appVersion: "2.4.0",
      os: `${Platform.OS} ${Platform.Version}`,
      screenshot: expect.any(Blob),
    },
  ]);
  const sent = board.bugs[0]?.screenshot;
  expect(sent?.type).toBe("image/png");
  expect(await sent?.text()).toBe("png bytes");
});

test("BUG-01 the sent view links to the new Issue on the Board", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const { user } = await openBugReport();
  await describeBug("The checkout button does nothing");
  await user.press(screen.getByRole("button", { name: "Send" }));

  await user.press(await screen.findByRole("link", { name: "Open on the Board" }));
  expect(openURL).toHaveBeenCalledWith(itemLink("I_1"));
});

test("BUG-01 a screenshot that cannot be read says so, keeps the text and sends nothing", async () => {
  globalThis.fetch = jest.fn(async () => Promise.reject(new TypeError("file not found")));
  const { board, user } = await openBugReport();
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText("The screenshot couldn't be read. Remove it and send again.")).toBeOnTheScreen();
  expect(screen.queryByText(FAILURE_LINES.network)).toBeNull();
  await user.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("What went wrong")).toHaveDisplayValue("Crash on launch");
  expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
  expect(board.bugs).toEqual([]);
});

test("BUG-01 an empty screenshot file says it cannot be read and sends nothing", async () => {
  globalThis.fetch = jest.fn(async () => ({ blob: async () => new Blob([], { type: "image/png" }) }) as Response);
  const { board, user } = await openBugReport();
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(FAILURE_LINES["screenshot-unreadable"])).toBeOnTheScreen();
  expect(board.bugs).toEqual([]);
});

test("KIT-02 I remove the screenshot and the bug is sent without it", async () => {
  const { board, user } = await openBugReport();
  await user.press(screen.getByRole("button", { name: "Remove screenshot" }));

  expect(screen.queryByLabelText("Screenshot")).toBeNull();
  await describeBug("The checkout button does nothing");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(BUG_SENT_TITLE)).toBeOnTheScreen();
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
  ["the key is wrong", { kind: "unauthorized", status: 401, message: "Unknown key" }, "This app's Gitback key isn't valid."],
  ["the install id cannot be read", { kind: "storage", status: null, message: "Error: Keychain locked" }, FAILURE_LINES.storage],
  ["network", { kind: "network", status: null, message: "TypeError: Network request failed" }, FAILURE_LINES.network],
  ["the image is too large", { kind: "too-large", status: 413, message: "Screenshot is over 5 MB" }, FAILURE_LINES["image-rejected"]],
  ["the image is not a PNG or JPEG", { kind: "unsupported-type", status: 415, message: "Not a PNG" }, FAILURE_LINES["image-rejected"]],
] as const;

test.each(bugFailures)("BUG-01 sending a bug when %s shows one line and keeps the text", async (_name, failure, line) => {
  const { board, user } = await openBugReport();
  board.failures.set("bugs", failure);
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(line)).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  await user.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("What went wrong")).toHaveDisplayValue("Crash on launch");
});

test("BUG-01 held for review on a bug says so, and Done closes", async () => {
  const { board, user } = await openBugReport();
  board.nextStatus = "held";
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(FAILURE_LINES["held-for-review"])).toBeOnTheScreen();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(board.bugs).toHaveLength(1);
  await user.press(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByLabelText("What went wrong")).toBeNull();
});

test("BUG-01 sending a bug to a Board that is no longer claimed shows the Board isn't available line and keeps the text", async () => {
  const { board, user } = await openBugReport();
  board.failures.set("bugs", { kind: "unclaimed", status: 403, message: "Board is no longer claimed" });
  await describeBug("Crash on launch");
  await user.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText(FAILURE_LINES["board-unavailable"])).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  await user.press(screen.getByRole("button", { name: "Back" }));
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
  await user.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(BUG_SENT_TITLE)).toBeOnTheScreen();
  expect(board.bugs).toHaveLength(1);
});
