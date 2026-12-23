import { MAX_POST_LENGTH } from "@gitback/core";
import { screen } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { captureScreen } from "react-native-view-shot";
import { FAILURE_LINES } from "../posts";
import { ANSWERED_FAILURES, CAPTURED_URI, choosePhoto, modalToClose, PHOTO_URI, press, pressAndroidBack, serveScreenshotFiles, typeDetails, typeTitle } from "../test/acts";
import { itemLink } from "../test/fake-client";
import { openBugReport } from "../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({ ...jest.requireActual("expo-image-manipulator"), ImageManipulator: { manipulate: jest.fn() } }));
jest.mock("expo-image-picker", () => ({ ...jest.requireActual("expo-image-picker"), launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-application", () => ({ nativeApplicationVersion: "2.4.0" }));

const TITLE = "Settings opens twice";
const DETAILS = "Tapping the row twice opens two copies.";
const OS = `${Platform.OS} ${Platform.Version}`;

beforeEach(() => {
  serveScreenshotFiles();
  jest.mocked(captureScreen).mockResolvedValue(CAPTURED_URI);
});
afterEach(() => jest.restoreAllMocks());

test("BUG-01 I send a bug and it carries the screenshot taken before the modal opened, the app version and the OS", async () => {
  const modalShownAtCapture: boolean[] = [];
  jest.mocked(captureScreen).mockImplementation(async () => {
    modalShownAtCapture.push(screen.queryByRole("header") !== null);
    return CAPTURED_URI;
  });
  const { board, user } = await openBugReport();
  expect(modalShownAtCapture).toEqual([false]);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: CAPTURED_URI });

  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  expect(board.bugs).toEqual([{ text: `${TITLE}\n\n${DETAILS}`, appVersion: "2.4.0", os: OS, screenshot: expect.any(Blob) }]);
  const sent = board.bugs[0]?.screenshot;
  expect(sent?.type).toBe("image/jpeg");
  expect(await sent?.text()).toBe("screen bytes");
  expect(captureScreen).toHaveBeenCalledWith({ format: "jpg", quality: 0.8 });
});

test("BUG-01 the screenshot dims in place while the bug sends, because React Native never recreates its view", async () => {
  await openBugReport();
  expect(screen.getByLabelText("Screenshot").parent).toHaveProp("collapsable", false);
});

test("BUG-01 View post opens the bug on the Board", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const { user } = await openBugReport();
  await typeTitle(TITLE);
  await press(user, "Send");

  await user.press(await screen.findByRole("link", { name: "View post" }));
  expect(openURL).toHaveBeenCalledWith(itemLink("I_1"));
});

test("KIT-05 a held bug says Held for review, with no View post, and Done closes", async () => {
  const { board, user } = await openBugReport();
  board.nextStatus = "held";
  await typeTitle(TITLE);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Held for review" })).toBeOnTheScreen();
  expect(screen.queryByRole("link")).toBeNull();
  expect(board.bugs).toHaveLength(1);
  await press(user, "Done");
  await modalToClose();
});

test("BUG-01 a refused bug says to reword it and keeps the title, details and screenshot", async () => {
  const { board, user } = await openBugReport();
  board.nextStatus = "dropped";
  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await press(user, "Send");

  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.refused);
  expect(board.bugs).toEqual([{ text: `${TITLE}\n\n${DETAILS}`, appVersion: "2.4.0", os: OS, screenshot: expect.any(Blob) }]);
  expect(screen.getByLabelText("Title")).toHaveDisplayValue(TITLE);
  expect(screen.getByLabelText("Details")).toHaveDisplayValue(DETAILS);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: CAPTURED_URI });
});

test.each([
  ["over the limit", FAILURE_LINES["over-limit"]],
  ["offline", FAILURE_LINES.offline],
  ["an unnamed server failure", FAILURE_LINES.offline],
  ["a Board that is no longer claimed", FAILURE_LINES.offline],
  ["a screenshot over 5 MB", FAILURE_LINES.offline],
] as const)("BUG-01 a bug answered with %s shows its line and keeps everything, and Send sends it again", async (answer, line) => {
  const { board, client, user } = await openBugReport();
  const bugs = jest.spyOn(client, "bugs");
  board.failures.set("bugs", ANSWERED_FAILURES[answer]);
  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await press(user, "Send");

  expect(await screen.findByRole("alert")).toHaveTextContent(line);
  const sent = { text: `${TITLE}\n\n${DETAILS}`, appVersion: "2.4.0", os: OS, screenshot: expect.any(Blob) };
  expect(bugs).toHaveBeenLastCalledWith(sent);
  expect(screen.getByLabelText("Title")).toHaveDisplayValue(TITLE);
  expect(screen.getByLabelText("Details")).toHaveDisplayValue(DETAILS);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: CAPTURED_URI });

  await press(user, "Send");
  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(board.bugs).toEqual([sent]);
});

test.each([
  ["cannot be read", async () => Promise.reject(new TypeError("file not found"))],
  ["is empty", async () => ({ blob: async () => new Blob([]) }) as Response],
])("BUG-01 a screenshot that %s sends nothing, shows the offline line and keeps the text", async (_state, fetchFile) => {
  const { board, user } = await openBugReport();
  globalThis.fetch = jest.fn(fetchFile);
  await typeTitle(TITLE);
  await press(user, "Send");

  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.offline);
  expect(screen.getByLabelText("Title")).toHaveDisplayValue(TITLE);
  expect(board.bugs).toEqual([]);
});

test("KIT-02 I remove the captured screenshot and the bug is sent without it", async () => {
  const { board, user } = await openBugReport();
  await press(user, "Remove screenshot");
  await typeTitle(TITLE);
  await press(user, "Send");

  await screen.findByRole("header", { name: "Posted" });
  expect(board.bugs).toEqual([{ text: TITLE, appVersion: "2.4.0", os: OS }]);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("KIT-02 I replace the captured screenshot with a photo and the bug carries the photo", async () => {
  const { board, user } = await openBugReport();
  await press(user, "Remove screenshot");
  await choosePhoto(user);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: PHOTO_URI });
  await typeTitle(TITLE);
  await press(user, "Send");

  await screen.findByRole("header", { name: "Posted" });
  expect(await board.bugs[0]?.screenshot?.text()).toBe("jpeg bytes");
});

test("Report a bug still opens when the capture fails, with Add screenshot in its place", async () => {
  jest.mocked(captureScreen).mockRejectedValue(new Error("no window"));
  await openBugReport();

  expect(screen.queryByLabelText("Screenshot")).toBeNull();
  expect(screen.getByRole("button", { name: "Add screenshot" })).toBeOnTheScreen();
});

test("BUG-01 either field can take all the room of a bug, and together they stop at its limit", async () => {
  const { board, user } = await openBugReport();
  const room = (field: string) => screen.getByLabelText(field).props.maxLength;
  expect(room("Title")).toBe(MAX_POST_LENGTH);
  await typeTitle("t".repeat(MAX_POST_LENGTH));
  expect(room("Details")).toBe(0);
  await typeTitle("t".repeat(3000));
  await typeDetails("d".repeat(room("Details")));
  expect(room("Title")).toBe(3000);
  await press(user, "Send");

  await screen.findByRole("header", { name: "Posted" });
  expect(board.bugs[0]?.text).toBe(`${"t".repeat(3000)}\n\n${"d".repeat(1998)}`);
  expect(board.bugs[0]?.text).toHaveLength(MAX_POST_LENGTH);
  expect(screen.getByText("t".repeat(3000))).toHaveProp("numberOfLines", 3);
});

test("BUG-01 a bug keeps its line breaks, and the result card shows its title on one line", async () => {
  const { board, user } = await openBugReport();
  await typeTitle(" Steps:\n1. Open Settings\n");
  await press(user, "Send");

  await screen.findByRole("header", { name: "Posted" });
  expect(screen.getByText("Steps: 1. Open Settings")).toBeOnTheScreen();
  expect(board.bugs[0]?.text).toBe("Steps:\n1. Open Settings");
});

test("Android's back press closes Report a bug", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  await openBugReport();
  await pressAndroidBack();

  await modalToClose();
});
