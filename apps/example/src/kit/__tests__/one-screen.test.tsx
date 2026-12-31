import { MAX_POST_LENGTH, MAX_SUPPORT_MESSAGE_LENGTH, MAX_TITLE_LENGTH } from "@gitback/core";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { launchImageLibraryAsync } from "expo-image-picker";
import { BackHandler, DeviceEventEmitter, Dimensions, Platform, StyleSheet } from "react-native";
import { GITBACK_ACTIONS, type GitbackAction } from "..";
import { PRIMARY_BUTTON_TEST_ID } from "../Look/controls";
import { MATCH_ROWS_TEST_ID } from "../Look/MatchRows";
import { FAILURE_LINES } from "../posts";
import { COLUMN_TEST_ID } from "../Screen/FeedbackSupportScreen";
import { TAB_LABELS, TAB_ORDER } from "../Screen/TabBar";
import { ANSWERED_FAILURES, CAPTURED_URI, choosePhoto, PHOTO_URI, press, serveScreenshotFiles, typeDetails, typeTitle, type Kit } from "../test/acts";
import { renderScreen } from "../test/render-screen";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({ ...jest.requireActual("expo-image-manipulator"), ImageManipulator: { manipulate: jest.fn() } }));
jest.mock("expo-image-picker", () => ({ ...jest.requireActual("expo-image-picker"), launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-application", () => ({ nativeApplicationVersion: "2.4.0" }));

const TITLE = "Bigger text in the reading list";
const DETAILS = "I read on the train.";
const EMAIL = "sam@example.com";
const OS = `${Platform.OS} ${Platform.Version}`;
const CAPTURED = { uri: CAPTURED_URI, type: "image/jpeg" };

const goTo = (user: Kit["user"], action: GitbackAction) => user.press(screen.getByRole("tab", { name: TAB_LABELS[action] }));
const typeMessage = (text: string) => fireEvent.changeText(screen.getByLabelText("Message"), text);
const typeEmail = (text: string) => fireEvent.changeText(screen.getByLabelText("Your email"), text);
const tabNames = () => screen.getAllByRole("tab").map((tab) => within(tab).getByText(/./).props.children);
const send = () => screen.getByRole("button", { name: "Send" });

beforeEach(() => void serveScreenshotFiles());
afterEach(() => jest.restoreAllMocks());

test("SCREEN-01 the screen opens on Bug, and each tab asks its own question", async () => {
  const { user } = await renderScreen();
  expect(tabNames()).toEqual(["Bug", "Feedback", "Request", "Support"]);
  expect(screen.getByRole("tab", { name: "Bug" })).toBeSelected();
  expect(screen.getByPlaceholderText("What went wrong?")).toBeOnTheScreen();

  await goTo(user, "feedback");
  expect(screen.getByRole("tab", { name: "Feedback" })).toBeSelected();
  expect(screen.getByRole("tab", { name: "Bug" })).not.toBeSelected();
  expect(screen.getByPlaceholderText("What is on your mind?")).toBeOnTheScreen();
  await goTo(user, "request");
  expect(screen.getByPlaceholderText("What would you like to do?")).toBeOnTheScreen();
  await goTo(user, "support");
  expect(screen.getByPlaceholderText("How can we help?")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Details")).toBeNull();
  expect(screen.queryByRole("button", { name: "Add screenshot" })).toBeNull();
});

test("SCREEN-01 switching tabs keeps my title, details, screenshot and email", async () => {
  const { user } = await renderScreen({ capturedScreenshot: CAPTURED });
  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await goTo(user, "support");
  expect(screen.getByLabelText("Message")).toHaveDisplayValue(TITLE);
  expect(screen.queryByLabelText("Screenshot")).toBeNull();
  await typeEmail(EMAIL);

  for (const action of ["feedback", "request", "bug"] as const) {
    await goTo(user, action);
    expect(screen.getByLabelText("Title")).toHaveDisplayValue(TITLE);
    expect(screen.getByLabelText("Details")).toHaveDisplayValue(DETAILS);
    expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: CAPTURED_URI });
  }
  await goTo(user, "support");
  expect(screen.getByLabelText("Your email")).toHaveDisplayValue(EMAIL);
});

test("SCREEN-02 I send a bug with its screenshot, app version and OS, and the result card shows above an empty composer", async () => {
  const { board, user } = await renderScreen({ capturedScreenshot: CAPTURED });
  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  expect(screen.getByRole("link", { name: "View post" })).toBeOnTheScreen();
  expect(board.bugs).toEqual([{ text: `${TITLE}\n\n${DETAILS}`, appVersion: "2.4.0", os: OS, screenshot: expect.any(Blob) }]);
  expect(await board.bugs[0]?.screenshot?.text()).toBe("screen bytes");
  expect(board.posts).toEqual([]);
  expect(screen.getByLabelText("Title")).toHaveDisplayValue("");
  expect(screen.getByLabelText("Details")).toHaveDisplayValue("");
  expect(screen.queryByLabelText("Screenshot")).toBeNull();
  expect(send()).toBeDisabled();
});

test.each([
  ["feedback", "feedback"],
  ["request", "feature"],
] as const)("SCREEN-02 I send from the %s tab as %s, with a photo, and see the result card", async (action, kind) => {
  const { board, user } = await renderScreen();
  await goTo(user, action);
  await typeTitle(TITLE);
  await typeDetails(DETAILS);
  await choosePhoto(user);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  expect(board.posts).toEqual([{ kind, title: TITLE, body: DETAILS, screenshot: expect.any(Blob) }]);
  expect(board.bugs).toEqual([]);
});

test("SCREEN-02 after a post the title and details are new fields, so neither keeps the height of what I sent, and the keyboard stays down", async () => {
  const { user } = await renderScreen();
  const typedIn = [screen.getByLabelText("Title"), screen.getByLabelText("Details")];
  await typeTitle(TITLE);
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  expect(screen.getByLabelText("Title")).not.toBe(typedIn[0]);
  expect(screen.getByLabelText("Details")).not.toBe(typedIn[1]);
  expect(screen.getByLabelText("Title")).toHaveProp("autoFocus", false);
});

test("SCREEN-02 I send a Support message once it has a valid email, and it leaves out what the other tabs hold", async () => {
  const { board, user } = await renderScreen({ capturedScreenshot: CAPTURED });
  await typeDetails(DETAILS);
  await goTo(user, "support");
  await typeMessage(TITLE);
  await typeEmail("sam@example");
  expect(send()).toBeDisabled();
  await typeEmail(` ${EMAIL} `);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Message sent" })).toBeOnTheScreen();
  expect(screen.getByText(`We'll reply to ${EMAIL}.`)).toBeOnTheScreen();
  expect(board.supportMessages).toEqual([{ message: TITLE, email: EMAIL }]);
  expect(screen.queryByLabelText("Your email")).toBeNull();

  await typeMessage("One more thing");
  expect(screen.queryByRole("header", { name: "Message sent" })).toBeNull();
  expect(screen.getByLabelText("Your email")).toHaveDisplayValue(` ${EMAIL} `);
});

test("SCREEN-02 after a Support message my details and screenshot stay for the other tabs, and the result card stays until I type or change tab", async () => {
  const { board, user } = await renderScreen({ capturedScreenshot: CAPTURED });
  await typeDetails(DETAILS);
  await goTo(user, "support");
  await typeEmail(EMAIL);
  await typeMessage(TITLE);
  await press(user, "Send");
  await screen.findByRole("header", { name: "Message sent" });
  expect(screen.getByLabelText("Message")).toHaveDisplayValue("");
  await typeMessage("  ");
  expect(screen.getByRole("header", { name: "Message sent" })).toBeOnTheScreen();

  await goTo(user, "bug");
  expect(screen.queryByRole("header", { name: "Message sent" })).toBeNull();
  expect(screen.getByLabelText("Details")).toHaveDisplayValue(DETAILS);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: CAPTURED_URI });
  await typeTitle("Plays twice");
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  expect(board.bugs).toEqual([{ text: `Plays twice\n\n${DETAILS}`, appVersion: "2.4.0", os: OS, screenshot: expect.any(Blob) }]);
  expect(screen.getByLabelText("Details")).toHaveDisplayValue("");
  expect(screen.queryByLabelText("Screenshot")).toBeNull();
});

test("SCREEN-02 while a post is being sent it cannot be edited, sent again or moved to another tab", async () => {
  const { board, client, user } = await renderScreen();
  let answer = () => {};
  const bugs = client.bugs;
  client.bugs = async (input) => {
    await new Promise<void>((resolve) => (answer = resolve));
    return bugs(input);
  };
  await typeTitle(TITLE);
  await press(user, "Send");

  expect(await screen.findByRole("button", { name: "Sending" })).toBeBusy();
  expect(screen.getByRole("button", { name: "Sending" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Add screenshot" })).toBeDisabled();
  expect(screen.getByLabelText("Title")).toHaveProp("editable", false);
  for (const tab of screen.getAllByRole("tab")) expect(tab).toBeDisabled();
  await act(async () => answer());
  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(board.bugs).toHaveLength(1);
});

test("SCREEN-03 the result card stays until I type the next post, and the next post is sent on its own", async () => {
  const { board, user } = await renderScreen();
  await goTo(user, "feedback");
  await typeTitle(TITLE);
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });

  await choosePhoto(user);
  await typeTitle("  ");
  expect(screen.getByRole("header", { name: "Posted" })).toBeOnTheScreen();
  await typeTitle("Dark mode");
  expect(screen.queryByRole("header", { name: "Posted" })).toBeNull();
  await press(user, "Send");
  await screen.findByText("Dark mode");
  expect(board.posts).toEqual([
    { kind: "feedback", title: TITLE },
    { kind: "feedback", title: "Dark mode", screenshot: expect.any(Blob) },
  ]);
});

test("SCREEN-03 typing details for the next post, or going to another tab, also removes the result card", async () => {
  const { user } = await renderScreen();
  await typeTitle(TITLE);
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  await typeDetails(DETAILS);
  expect(screen.queryByRole("header", { name: "Posted" })).toBeNull();

  await typeTitle(TITLE);
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  await goTo(user, "request");
  expect(screen.queryByRole("header", { name: "Posted" })).toBeNull();
});

test("SCREEN-03 on the result card of a held post I save an email for replies and stop it", async () => {
  const { board, user } = await renderScreen();
  board.nextStatus = "held";
  await typeTitle(TITLE);
  await press(user, "Send");
  expect(await screen.findByRole("header", { name: "Held for review" })).toBeOnTheScreen();
  expect(screen.queryByRole("link", { name: "View post" })).toBeNull();

  await fireEvent.changeText(screen.getByLabelText("Email for replies"), EMAIL);
  board.failures.set("feedback-email-post", ANSWERED_FAILURES.offline);
  await press(user, "Save");
  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.offline);
  await press(user, "Save");
  expect(await screen.findByText("Replies go to")).toBeOnTheScreen();
  expect([...board.emails]).toEqual([["I_1", EMAIL]]);
  await press(user, "Stop emails");
  await screen.findByLabelText("Email for replies");
  expect([...board.emails]).toEqual([]);
});

test.each(TAB_ORDER)("SCREEN-04 a failed send from the %s tab shows its line, keeps everything, and Send sends it again", async (action) => {
  const { board, user } = await renderScreen({ capturedScreenshot: CAPTURED });
  await typeDetails(DETAILS);
  await goTo(user, action);
  const operation = ({ bug: "bugs", support: "support", feedback: "feedback", request: "feedback" } as const)[action];
  board.failures.set(operation, ANSWERED_FAILURES["over the limit"]);
  const field = action === "support" ? "Message" : "Title";
  await fireEvent.changeText(screen.getByLabelText(field), TITLE);
  if (action === "support") await typeEmail(EMAIL);
  await press(user, "Send");

  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES["over-limit"]);
  expect(screen.getByLabelText(field)).toHaveDisplayValue(TITLE);
  if (action === "support") {
    expect(screen.getByLabelText("Your email")).toHaveDisplayValue(EMAIL);
    await goTo(user, "bug");
  }
  expect(screen.getByLabelText("Details")).toHaveDisplayValue(DETAILS);
  expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: CAPTURED_URI });
  await goTo(user, action);
  await press(user, "Send");
  expect(await screen.findByRole("header", { name: action === "support" ? "Message sent" : "Posted" })).toBeOnTheScreen();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(board.bugs.length + board.posts.length + board.supportMessages.length).toBe(1);
});

test("SCREEN-04 a refused post says to reword it, and typing or changing tab removes the line", async () => {
  const { board, user } = await renderScreen();
  board.nextStatus = "dropped";
  await typeTitle(TITLE);
  await press(user, "Send");
  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.refused);
  await typeTitle(`${TITLE}!`);
  expect(screen.queryByRole("alert")).toBeNull();

  await press(user, "Send");
  await screen.findByRole("alert");
  await goTo(user, "feedback");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByLabelText("Title")).toHaveDisplayValue(`${TITLE}!`);
});

test("SCREEN-04 a photo library that fails to open says so", async () => {
  const { user } = await renderScreen();
  jest.mocked(launchImageLibraryAsync).mockRejectedValueOnce(new Error("no library"));
  await press(user, "Add screenshot");
  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.offline);
});

test("SCREEN-05 matches show only on Request, for text typed there or carried over, and I can Vote", async () => {
  const { board, user } = await renderScreen();
  board.items.push({ id: "D_text", number: 3, title: "Larger text in the reader", votes: { web: 2, app: 1 } });
  await typeTitle(TITLE);
  await goTo(user, "request");
  expect(screen.getByLabelText("Looking for matches")).toBeOnTheScreen();
  await user.press(await screen.findByRole("button", { name: "Vote on Larger text in the reader, 3 Votes" }));
  expect(await screen.findByRole("button", { name: "Take back Vote on Larger text in the reader, 4 Votes" })).toBeOnTheScreen();
  expect([...board.voted]).toEqual(["D_text"]);
  expect(board.searches).toEqual([TITLE]);

  await goTo(user, "feedback");
  expect(screen.queryByTestId(MATCH_ROWS_TEST_ID)).toBeNull();
  await goTo(user, "request");
  expect(await screen.findByRole("button", { name: "Take back Vote on Larger text in the reader, 4 Votes" })).toBeOnTheScreen();
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  expect(screen.queryByTestId(MATCH_ROWS_TEST_ID)).toBeNull();
});

test("SCREEN-06 on Android the back arrow and the back press leave the screen", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  const remove = jest.fn();
  const listen = jest.spyOn(BackHandler, "addEventListener").mockReturnValue({ remove });
  const onBack = jest.fn();
  const { user } = await renderScreen({ onBack });
  expect(screen.getByRole("header", { name: "Feedback & Support" })).toBeOnTheScreen();
  await press(user, "Back");
  expect(onBack).toHaveBeenCalledTimes(1);

  const [event, pressBack] = listen.mock.lastCall ?? [];
  expect(event).toBe("hardwareBackPress");
  const handled = await act(async () => (pressBack as unknown as () => boolean)());
  expect(handled).toBe(true);
  expect(onBack).toHaveBeenCalledTimes(2);
  await screen.unmount();
  expect(remove).toHaveBeenCalledTimes(1);
});

test("SCREEN-06 without onBack my app's own navigator draws the bar and handles the back press", async () => {
  const listen = jest.spyOn(BackHandler, "addEventListener");
  await renderScreen();
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  expect(screen.queryByRole("header")).toBeNull();
  expect(listen).not.toHaveBeenCalled();
});

test.each(GITBACK_ACTIONS)("SCREEN-07 %s left out of my config has no tab, and the first one left opens", async (left) => {
  await renderScreen({ actions: GITBACK_ACTIONS.filter((action) => action !== left) });
  const shown = TAB_ORDER.filter((action) => action !== left);
  expect(tabNames()).toEqual(shown.map((action) => TAB_LABELS[action]));
  expect(screen.getAllByRole("tab")[0]).toBeSelected();
});

test("SCREEN-08 a long Support message moved to Feedback keeps every word, in the body", async () => {
  const { board, user } = await renderScreen();
  await goTo(user, "support");
  expect(screen.getByLabelText("Message")).toHaveProp("maxLength", MAX_SUPPORT_MESSAGE_LENGTH);
  const long = "word ".repeat(100).trim();
  await typeMessage(long);
  await goTo(user, "feedback");
  expect(screen.getByLabelText("Title")).toHaveDisplayValue(long);
  expect(screen.getByLabelText("Title")).toHaveProp("maxLength", long.length);
  await typeDetails(DETAILS);
  await press(user, "Send");

  await screen.findByRole("header", { name: "Posted" });
  expect(board.posts).toEqual([{ kind: "feedback", title: expect.stringMatching(/^word .*…$/), body: `${long}\n\n${DETAILS}` }]);
  expect(board.posts[0]?.title.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
});

test("SCREEN-08 line breaks written in Support stay in the text sent from another tab, and leave its title", async () => {
  const { board, user } = await renderScreen();
  const steps = `Steps:\n1. ${"Open Settings ".repeat(20).trim()}\n2. Close it`;
  await goTo(user, "support");
  await typeMessage(steps);
  await goTo(user, "bug");
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  expect(board.bugs[0]?.text).toBe(steps);

  await goTo(user, "support");
  await typeMessage(steps);
  await goTo(user, "feedback");
  await press(user, "Send");
  await screen.findByRole("header", { name: "Posted" });
  expect(screen.getByText(steps.replaceAll("\n", " "))).toBeOnTheScreen();
  expect(board.posts).toEqual([{ kind: "feedback", title: expect.stringMatching(/^Steps: 1\. Open Settings .*…$/), body: steps }]);
});

test("SCREEN-08 the Bug tab takes a first field longer than a title, and the two fields stop at 5,000 together", async () => {
  await renderScreen();
  expect(screen.getByLabelText("Title")).toHaveProp("maxLength", MAX_POST_LENGTH);
  await typeTitle("t".repeat(3000));
  expect(screen.getByLabelText("Details")).toHaveProp("maxLength", 1998);
});

test("SCREEN-08 a message too long for a bug or feedback cannot be sent there until I shorten it", async () => {
  const { user } = await renderScreen();
  await goTo(user, "support");
  await typeMessage("m".repeat(MAX_POST_LENGTH + 1));
  for (const action of ["bug", "feedback", "request"] as const) {
    await goTo(user, action);
    expect(send()).toBeDisabled();
  }
  await typeTitle("m".repeat(MAX_POST_LENGTH));
  await waitFor(() => expect(send()).toBeEnabled());
});

test("the column sits 8 above the keyboard and 42 above the bottom edge without one", async () => {
  await renderScreen();
  const column = () => StyleSheet.flatten(screen.getByTestId(COLUMN_TEST_ID).props.style);
  expect(column()).toMatchObject({ justifyContent: "flex-end", paddingBottom: 42 });
  const screenY = Dimensions.get("window").height - 336;
  await act(async () => {
    DeviceEventEmitter.emit("keyboardWillShow", { duration: 250, easing: "keyboard", endCoordinates: { screenX: 0, screenY, width: 402, height: 336 } });
  });
  expect(column()).toMatchObject({ paddingBottom: 336 + 8 });
});

test("the screen takes my app's theme", async () => {
  await renderScreen({ theme: { colors: { accent: "#2f6b3f" }, radius: 10, fontFamily: "Georgia" } });
  await typeTitle(TITLE);
  expect(screen.getByTestId(PRIMARY_BUTTON_TEST_ID)).toHaveStyle({ backgroundColor: "#2f6b3f", borderRadius: 10 });
  expect(screen.getByLabelText("Title")).toHaveStyle({ fontFamily: "Georgia" });
  expect(screen.getByText("Bug")).toHaveStyle({ fontFamily: "Georgia" });
});

test("a photo takes the place of the captured screenshot", async () => {
  const { user } = await renderScreen({ capturedScreenshot: CAPTURED });
  await choosePhoto(user);
  await waitFor(() => expect(screen.getByLabelText("Screenshot")).toHaveProp("source", { uri: PHOTO_URI }));
  await press(user, "Remove screenshot");
  expect(screen.queryByLabelText("Screenshot")).toBeNull();
});
