import { MAX_POST_LENGTH, MAX_TITLE_LENGTH } from "@gitback/core";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { ImageManipulator } from "expo-image-manipulator";
import { launchImageLibraryAsync } from "expo-image-picker";
import { Keyboard, Linking, Platform, TextInput } from "react-native";
import { FAILURE_LINES } from "../posts";
import { ANSWERED_FAILURES, choosePhoto, modalToClose, PHOTO_URI, pickPhotoOfType, press, pressAndroidBack, serveScreenshotFiles, tapOutside, typeDetails, typeTitle } from "../test/acts";
import { itemLink } from "../test/fake-client";
import { openFeedback } from "../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({ ...jest.requireActual("expo-image-manipulator"), ImageManipulator: { manipulate: jest.fn() } }));
jest.mock("expo-image-picker", () => ({ ...jest.requireActual("expo-image-picker"), launchImageLibraryAsync: jest.fn() }));

const TITLE = "Bigger text in the reading list";
const LONGER_THAN_CLOSING_MS = 400;
const DETAILS = "I read on the train every morning.";

beforeEach(() => void serveScreenshotFiles());
afterEach(() => jest.restoreAllMocks());

test("POST-01 I send feedback with a title and details and see it posted", async () => {
  const { board, user } = await openFeedback();
  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  expect(board.posts).toEqual([{ kind: "feedback", title: TITLE, body: DETAILS }]);
});

test("POST-01 feedback without details carries only its title, on one line", async () => {
  const { board, user } = await openFeedback();
  await typeTitle(" Bigger text\n in the reading list ");
  await press(user, "Send");

  await screen.findByRole("header", { name: "Posted" });
  expect(board.posts).toEqual([{ kind: "feedback", title: TITLE }]);
});

test("POST-01 View post opens the new post on the Board, and Done closes the modal", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const { user } = await openFeedback();
  await typeTitle(TITLE);
  await press(user, "Send");

  await user.press(await screen.findByRole("link", { name: "View post" }));
  expect(openURL).toHaveBeenCalledWith(itemLink("D_1"));
  await press(user, "Done");
  await modalToClose();
});

test("POST-01 Send stays off until I write a title", async () => {
  await openFeedback();
  const send = () => screen.getByRole("button", { name: "Send" });
  expect(send()).toBeDisabled();
  await typeDetails(DETAILS);
  await typeTitle("   ");
  expect(send()).toBeDisabled();
  await typeTitle(TITLE);
  expect(send()).toBeEnabled();
});

test("POST-01 while sending the keyboard goes down and nothing can be pressed, edited or closed", async () => {
  const { board, client, user } = await openFeedback();
  const dismissKeyboard = jest.spyOn(Keyboard, "dismiss");
  const answer = client.feedback;
  let release = () => {};
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  client.feedback = async (input) => {
    await waiting;
    return answer(input);
  };
  await typeTitle(TITLE);
  await press(user, "Send");

  expect(dismissKeyboard).toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Sending" })).toBeBusy();
  for (const name of ["Sending", "Cancel", "Close", "Add screenshot"]) expect(screen.getByRole("button", { name })).toBeDisabled();
  expect(screen.getByLabelText("Title")).toHaveProp("editable", false);
  expect(screen.getByLabelText("Details")).toHaveProp("editable", false);
  await pressAndroidBack();
  await tapOutside();
  await act(async () => new Promise((resolve) => setTimeout(resolve, LONGER_THAN_CLOSING_MS)));
  expect(screen.getByRole("header", { name: "Send feedback" })).toBeOnTheScreen();

  await act(async () => release());
  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(board.posts).toHaveLength(1);
});

test("KIT-05 held feedback says Held for review, with no View post", async () => {
  const { board, user } = await openFeedback();
  board.nextStatus = "held";
  await typeTitle(TITLE);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Held for review" })).toBeOnTheScreen();
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByLabelText("Email for replies")).toBeOnTheScreen();
  expect(board.posts).toEqual([{ kind: "feedback", title: TITLE }]);
});

test("POST-01 refused feedback says to reword it and keeps the title, details and screenshot", async () => {
  const { board, user } = await openFeedback();
  board.nextStatus = "dropped";
  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await choosePhoto(user);
  await press(user, "Send");

  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.refused);
  expect(board.posts).toEqual([{ kind: "feedback", title: TITLE, body: DETAILS, screenshot: expect.any(Blob) }]);
  expect(screen.getByLabelText("Title")).toHaveDisplayValue(TITLE);
  expect(screen.getByLabelText("Details")).toHaveDisplayValue(DETAILS);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: PHOTO_URI });
});

test.each([
  ["over the limit", FAILURE_LINES["over-limit"]],
  ["offline", FAILURE_LINES.offline],
  ["an unnamed server failure", FAILURE_LINES.offline],
  ["a Board that is no longer claimed", FAILURE_LINES.offline],
  ["a screenshot over 5 MB", FAILURE_LINES.offline],
] as const)("POST-01 feedback answered with %s shows its line and keeps everything, and Send sends it again", async (answer, line) => {
  const { board, client, user } = await openFeedback();
  const feedback = jest.spyOn(client, "feedback");
  board.failures.set("feedback", ANSWERED_FAILURES[answer]);
  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await choosePhoto(user);
  await press(user, "Send");

  expect(await screen.findByRole("alert")).toHaveTextContent(line);
  const sent = { kind: "feedback", title: TITLE, body: DETAILS, screenshot: expect.any(Blob) };
  expect(feedback).toHaveBeenLastCalledWith(sent);
  expect(screen.getByLabelText("Title")).toHaveDisplayValue(TITLE);
  expect(screen.getByLabelText("Details")).toHaveDisplayValue(DETAILS);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: PHOTO_URI });

  await press(user, "Send");
  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(board.posts).toEqual([sent]);
});

test.each([
  ["the title", () => typeTitle("Larger text")],
  ["the details", () => typeDetails("On the train")],
])("POST-01 editing %s after a failed send clears the error line", async (_field, edit) => {
  const { board, user } = await openFeedback();
  board.failures.set("feedback", ANSWERED_FAILURES.offline);
  await typeTitle(TITLE);
  await press(user, "Send");
  await screen.findByRole("alert");

  await edit();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("KIT-02 I choose a photo and it is sent with my feedback", async () => {
  const { board, user } = await openFeedback();
  await typeTitle(TITLE);
  await choosePhoto(user);
  expect(screen.queryByRole("button", { name: "Add screenshot" })).toBeNull();
  expect(launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: "images", preferredAssetRepresentationMode: "compatible" }));
  await press(user, "Send");

  await screen.findByRole("header", { name: "Posted" });
  const sent = board.posts[0]?.screenshot;
  expect(sent?.type).toBe("image/jpeg");
  expect(await sent?.text()).toBe("jpeg bytes");
});

test("KIT-02 an iPhone photo of 24 megapixels is sent as a JPEG that fits the longest screenshot, compressed once", async () => {
  const { saveAsync } = serveScreenshotFiles();
  const { user } = await openFeedback();
  await choosePhoto(user);

  expect(launchImageLibraryAsync).toHaveBeenCalledWith(expect.not.objectContaining({ quality: expect.anything() }));
  expect(ImageManipulator.manipulate).toHaveBeenCalledWith(expect.any(String), { maxWidth: 2868, maxHeight: 2868 });
  expect(saveAsync).toHaveBeenCalledWith({ compress: 0.8, format: "jpeg" });
});

test.each(["image/heic", "image/webp", "image/png"])("KIT-02 a photo that was %s is sent as JPEG", async (original) => {
  const { board, user } = await openFeedback();
  await typeTitle(TITLE);
  await choosePhoto(user, original);
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  expect(board.posts[0]?.screenshot?.type).toBe("image/jpeg");
});

test("KIT-02 a photo that cannot be shrunk shows the offline line, and my feedback can still be sent", async () => {
  const { saveAsync } = serveScreenshotFiles();
  saveAsync.mockRejectedValueOnce(new Error("Could not load the image"));
  const { board, user } = await openFeedback();
  await pickPhotoOfType(user, "image/jpeg");
  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.offline);
  expect(screen.queryByLabelText("Screenshot")).toBeNull();
  await typeTitle(TITLE);
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  expect(board.posts).toEqual([{ kind: "feedback", title: TITLE }]);
});

test("KIT-02 I remove a chosen photo and my feedback is sent without it", async () => {
  const { board, user } = await openFeedback();
  await typeTitle(TITLE);
  await choosePhoto(user);
  await press(user, "Remove screenshot");
  expect(screen.queryByLabelText("Screenshot")).toBeNull();
  expect(screen.getByRole("button", { name: "Add screenshot" })).toBeOnTheScreen();
  await press(user, "Send");

  await screen.findByRole("header", { name: "Posted" });
  expect(board.posts).toEqual([{ kind: "feedback", title: TITLE }]);
});

test("KIT-02 leaving the photo library without a photo changes nothing", async () => {
  jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({ canceled: true, assets: null });
  const { user } = await openFeedback();
  await press(user, "Add screenshot");

  expect(screen.getByRole("button", { name: "Add screenshot" })).toBeOnTheScreen();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("KIT-02 a photo library that cannot open shows the offline line", async () => {
  jest.mocked(launchImageLibraryAsync).mockRejectedValueOnce(new Error("No activity"));
  const { user } = await openFeedback();
  await press(user, "Add screenshot");

  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.offline);
});

test("Return in the title moves to the details and does not send", async () => {
  const { board } = await openFeedback();
  await typeTitle(TITLE);
  const focus = jest.spyOn(TextInput.prototype, "focus");
  await fireEvent(screen.getByLabelText("Title"), "submitEditing");

  expect(focus.mock.contexts).toEqual([expect.objectContaining({ props: expect.objectContaining({ accessibilityLabel: "Details" }) })]);
  expect(board.posts).toEqual([]);
});

test("the fields stop at the server's limits", async () => {
  await openFeedback();
  expect(screen.getByLabelText("Title")).toHaveProp("maxLength", MAX_TITLE_LENGTH);
  expect(screen.getByLabelText("Details")).toHaveProp("maxLength", MAX_POST_LENGTH);
});

test.each(["Cancel", "Close"])("%s closes the modal without sending", async (button) => {
  const { board, user } = await openFeedback();
  await typeTitle(TITLE);
  await press(user, button);

  await modalToClose();
  expect(board.posts).toEqual([]);
});

test("a tap outside the modal closes it", async () => {
  await openFeedback();
  await tapOutside();

  await modalToClose();
});

test("Android's back press closes the open modal, which can then open again", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  const { user } = await openFeedback();
  await pressAndroidBack();
  await modalToClose();

  await press(user, "Send feedback");
  expect(screen.getByRole("header", { name: "Send feedback" })).toBeOnTheScreen();
});
