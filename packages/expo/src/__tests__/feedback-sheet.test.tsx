import { MAX_POST_LENGTH, MAX_QUERY_LENGTH, MAX_TITLE_LENGTH } from "@gitback/core";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { FAILURE_LINES } from "../failures";
import { ASKED_ALREADY_TITLE } from "../FeedbackSheet";
import { itemLink } from "../../test/fake-client";
import { openFeedback } from "../../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));

type Kit = Awaited<ReturnType<typeof openFeedback>>;

const typeFeedback = async (text: string) => fireEvent.changeText(screen.getByLabelText("Your feedback"), text);
const press = (user: Kit["user"], name: string | RegExp) => user.press(screen.getByRole("button", { name }));
const darkModeAsked = (board: Kit["board"], app = 1) =>
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 0, app } });

test("POST-01 I post feedback and see the new item", async () => {
  const { board, user } = await openFeedback();
  await typeFeedback("Dark mode for the reader\nThe white page hurts at night.");
  await press(user, "Send");

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(screen.getByText("Dark mode for the reader")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  expect(board.posts).toEqual([{ title: "Dark mode for the reader", body: "The white page hurts at night." }]);
});

test("POST-01 one long paragraph posts with the start as its title and the whole text as its body", async () => {
  const { board, user } = await openFeedback();
  const paragraph = `When I open the reading list on the train ${"the saved articles do not load ".repeat(8)}so please keep them offline`;
  await typeFeedback(paragraph);
  await press(user, "Send");

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  const [posted] = board.posts;
  expect(posted?.title.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
  expect(posted?.title).toMatch(/^When I open the reading list on the train the saved .*…$/);
  expect(posted?.body).toBe(paragraph);
});

test("POST-01 the posted view links to the new item on the Board", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const { user } = await openFeedback();
  await typeFeedback("Dark mode for the reader");
  await press(user, "Send");

  await user.press(await screen.findByRole("link", { name: "Open on the Board" }));
  expect(openURL).toHaveBeenCalledWith(itemLink("D_1"));
});

test("POST-01 Done on the posted view closes the dialog", async () => {
  const { user } = await openFeedback();
  await typeFeedback("Dark mode for the reader");
  await press(user, "Send");
  await user.press(await screen.findByRole("button", { name: "Done" }));

  expect(screen.queryByText("Posted")).toBeNull();
  expect(screen.queryByLabelText("Your feedback")).toBeNull();
});

test("POST-01 Send stays off until I write something", async () => {
  await openFeedback();
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  await typeFeedback("   ");
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  await typeFeedback("Dark mode");
  expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
});

test("MATCH-01 when someone asked this already, Send shows their item with its Vote count before posting", async () => {
  const { board, user } = await openFeedback();
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 3, app: 2 } });
  await typeFeedback("dark theme");
  expect(board.searches).toEqual([]);
  await press(user, "Send");

  expect(await screen.findByText(ASKED_ALREADY_TITLE)).toBeOnTheScreen();
  expect(screen.getByText("Dark mode please")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Vote on Dark mode please" })).toHaveTextContent("Vote 5");
  expect(board.searches).toEqual(["dark theme"]);
  expect(board.posts).toEqual([]);
});

test("MATCH-01 with no matches, Send posts straight away", async () => {
  const { board, user } = await openFeedback();
  board.items.push({ id: "D_9", number: 9, title: "Offline sync", votes: { web: 0, app: 1 } });
  await typeFeedback("dark theme");
  await press(user, "Send");

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(screen.queryByText(ASKED_ALREADY_TITLE)).toBeNull();
  expect(board.searches).toEqual(["dark theme"]);
  expect(board.posts).toEqual([{ title: "dark theme" }]);
});

test("MATCH-01 a long text whose limit falls inside an emoji is searched without half an emoji, and posts", async () => {
  const { board, user } = await openFeedback();
  const start = "a".repeat(MAX_QUERY_LENGTH - 1);
  await typeFeedback(`${start}😀 more`);
  await press(user, "Send");

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(board.searches).toEqual([start]);
});

test("MATCH-01 Back from the asked-already step returns to my text", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode\nfor the reader");
  await press(user, "Send");
  await screen.findByText(ASKED_ALREADY_TITLE);
  await press(user, "Back");

  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("dark mode\nfor the reader");
  expect(screen.queryByText(ASKED_ALREADY_TITLE)).toBeNull();
  expect(board.posts).toEqual([]);
});

test("MATCH-01 after I Vote on a match the step offers Done, which closes without posting", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode");
  await press(user, "Send");
  expect(await screen.findByRole("button", { name: "Post mine anyway" })).toBeOnTheScreen();
  await press(user, "Vote on Dark mode please");

  await screen.findByRole("button", { name: "Take back Vote on Dark mode please" });
  expect(screen.queryByRole("button", { name: "Post mine anyway" })).toBeNull();
  await press(user, "Done");

  expect(screen.queryByText(ASKED_ALREADY_TITLE)).toBeNull();
  expect(board.posts).toEqual([]);
  expect(board.items[0]?.votes.app).toBe(2);
});

test("MATCH-01 Post mine anyway posts my feedback", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode for the reader");
  await press(user, "Send");
  await user.press(await screen.findByRole("button", { name: "Post mine anyway" }));

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(board.posts).toEqual([{ title: "dark mode for the reader" }]);
});

test("VOTE-01 I Vote on a match and take it back", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode");
  await press(user, "Send");
  await user.press(await screen.findByRole("button", { name: "Vote on Dark mode please" }));

  const voted = await screen.findByRole("button", { name: "Take back Vote on Dark mode please" });
  expect(voted).toHaveTextContent("Voted 2");
  expect(voted).toBeSelected();
  expect(board.items[0]?.votes.app).toBe(2);

  await user.press(voted);
  const unvoted = await screen.findByRole("button", { name: "Vote on Dark mode please" });
  expect(unvoted).toHaveTextContent("Vote 1");
  expect(unvoted).not.toBeSelected();
  expect(board.items[0]?.votes.app).toBe(1);
  expect(screen.getByRole("button", { name: "Post mine anyway" })).toBeOnTheScreen();
});

test("PRIV-01 on a posts-only Board I see no matches and no Vote control, and can still post", async () => {
  const { board, user } = await openFeedback();
  board.published = false;
  darkModeAsked(board);
  await typeFeedback("dark mode");
  await press(user, "Send");

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(screen.queryByText(ASKED_ALREADY_TITLE)).toBeNull();
  expect(screen.queryByRole("button", { name: /Vote/ })).toBeNull();
  expect(board.searches).toEqual(["dark mode"]);
  expect(board.posts).toEqual([{ title: "dark mode" }]);
});

const postFailures = [
  ["rate limited", { kind: "capped", status: 429, message: "cap" }, FAILURE_LINES["rate-limited"]],
  ["the key is wrong", { kind: "unauthorized", status: 401, message: "Unknown key" }, "This app's Gitback key isn't valid."],
  ["network", { kind: "network", status: null, message: "TypeError: Network request failed" }, FAILURE_LINES.network],
  ["the install id cannot be read", { kind: "storage", status: null, message: "Error: Keychain locked" }, FAILURE_LINES.storage],
  ["the Board is no longer claimed", { kind: "unclaimed", status: 403, message: "Board is no longer claimed" }, FAILURE_LINES["board-unavailable"]],
  ["Gitback answers with an error it does not document", { kind: "server", status: 500, message: "Internal Server Error" }, "Gitback had a problem. Try again in a little while."],
] as const;

test.each(postFailures)("POST-01 posting feedback when %s shows one line, and Back keeps the text", async (_name, failure, line) => {
  const { board, user } = await openFeedback();
  board.failures.set("feedback", failure);
  await typeFeedback("Dark mode");
  await press(user, "Send");

  expect(await screen.findByText(line)).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(board.posts).toEqual([]);
  await press(user, "Back");
  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("Dark mode");
  expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
});

test("POST-01 Try again after a failed post sends the same text", async () => {
  const { board, user } = await openFeedback();
  board.failures.set("feedback", { kind: "network", status: null, message: "TypeError: Network request failed" });
  await typeFeedback("Dark mode");
  await press(user, "Send");
  await screen.findByText(FAILURE_LINES.network);
  await press(user, "Try again");

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(board.posts).toEqual([{ title: "Dark mode" }]);
});

test("POST-01 posting from the asked-already step on a Board that is no longer claimed shows the line, and Back keeps the text", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  board.failures.set("feedback", { kind: "unclaimed", status: 403, message: "Board is no longer claimed" });
  await typeFeedback("dark mode");
  await press(user, "Send");
  await user.press(await screen.findByRole("button", { name: "Post mine anyway" }));

  expect(await screen.findByText(FAILURE_LINES["board-unavailable"])).toBeOnTheScreen();
  expect(board.posts).toEqual([]);
  await press(user, "Back");
  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("dark mode");
});

test("VOTE-01 a Vote when the install id cannot be read shows the storage line", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode");
  await press(user, "Send");
  const vote = await screen.findByRole("button", { name: "Vote on Dark mode please" });
  board.failures.set("votes-post", { kind: "storage", status: null, message: "Error: Keychain locked" });
  await user.press(vote);

  expect(await screen.findByText(FAILURE_LINES.storage)).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByText(ASKED_ALREADY_TITLE)).toBeOnTheScreen();
});

test("POST-01 held for review on a feedback post says so, and Done closes", async () => {
  const { board, user } = await openFeedback();
  board.nextStatus = "held";
  await typeFeedback("Dark mode");
  await press(user, "Send");

  expect(await screen.findByText(FAILURE_LINES["held-for-review"])).toBeOnTheScreen();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByText("Posted")).toBeNull();
  expect(board.posts).toEqual([{ title: "Dark mode" }]);
  await press(user, "Done");
  expect(screen.queryByText(FAILURE_LINES["held-for-review"])).toBeNull();
});

test("MATCH-01 Feedback turned off when I send shows one line, and Back keeps the text", async () => {
  const { board, user } = await openFeedback();
  board.failures.set("feedback-matches", { kind: "feedback-off", status: 404, message: "Feedback Module is off" });
  await typeFeedback("dark mode");
  await press(user, "Send");

  expect(await screen.findByText(FAILURE_LINES["feedback-off"])).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(board.posts).toEqual([]);
  await press(user, "Back");
  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("dark mode");
});

test("VOTE-01 a Vote on an item that left the Board says so, not that Feedback is off", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode");
  await press(user, "Send");
  const vote = await screen.findByRole("button", { name: "Vote on Dark mode please" });
  board.items.length = 0;
  await user.press(vote);

  expect(await screen.findByText("This item is no longer on the Board.")).toBeOnTheScreen();
  expect(screen.queryByText(FAILURE_LINES["feedback-off"])).toBeNull();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
});

test("PRIV-01 a Vote refused because the Board is not published returns to my text, and the next Send posts without asking", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode");
  await press(user, "Send");
  const vote = await screen.findByRole("button", { name: "Vote on Dark mode please" });
  board.published = false;
  await user.press(vote);

  expect(await screen.findByLabelText("Your feedback")).toHaveDisplayValue("dark mode");
  expect(screen.queryByRole("button", { name: /Vote/ })).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();

  await press(user, "Send");
  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(board.searches).toEqual(["dark mode"]);
});

test("Cancel and the close button close the dialog", async () => {
  const { user } = await openFeedback();
  await press(user, "Cancel");
  expect(screen.queryByLabelText("Your feedback")).toBeNull();

  await press(user, "Send feedback");
  await press(user, "Close");
  expect(screen.queryByLabelText("Your feedback")).toBeNull();
});

const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

test("POST-01 one long word of emoji clips into a title without splitting an emoji", async () => {
  const { board, user } = await openFeedback();
  const emoji = "😀".repeat(150);
  await typeFeedback(emoji);
  await press(user, "Send");

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  const [posted] = board.posts;
  expect(posted?.title.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
  expect(posted?.title).toMatch(/^(😀)+…$/);
  expect(posted?.title).not.toMatch(LONE_SURROGATE);
  expect(posted?.body).toBe(emoji);
});

test("POST-01 the field stops taking text at the server's body limit", async () => {
  const { user } = await openFeedback();
  const field = screen.getByLabelText("Your feedback");
  await typeFeedback("a".repeat(MAX_POST_LENGTH - 1));
  await user.type(field, "bcd");

  expect(field).toHaveDisplayValue(`${"a".repeat(MAX_POST_LENGTH - 1)}b`);
});

test("VOTE-01 Back then Send again keeps the Votes I cast", async () => {
  const { board, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode");
  await press(user, "Send");
  await user.press(await screen.findByRole("button", { name: "Vote on Dark mode please" }));
  await screen.findByRole("button", { name: "Take back Vote on Dark mode please" });
  await press(user, "Back");
  await press(user, "Send");

  const voted = await screen.findByRole("button", { name: "Take back Vote on Dark mode please" });
  expect(voted).toHaveTextContent("Voted 2");
  expect(voted).toBeSelected();
  expect(screen.getByRole("button", { name: "Done" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Post mine anyway" })).toBeNull();
  expect(board.items[0]?.votes.app).toBe(2);
});

test("VOTE-01 a double tap on Vote sends one request, and Back and Post mine anyway wait for it", async () => {
  const { board, client, user } = await openFeedback();
  darkModeAsked(board);
  await typeFeedback("dark mode");
  await press(user, "Send");
  const vote = await screen.findByRole("button", { name: "Vote on Dark mode please" });

  const castVote = client["votes-post"];
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const votesPost = jest.fn(async (input: Parameters<typeof castVote>[0]) => {
    await held;
    return castVote(input);
  });
  client["votes-post"] = votesPost;

  await fireEvent.press(vote);
  await fireEvent.press(vote);
  expect(votesPost).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Vote on Dark mode please" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Post mine anyway" })).toBeDisabled();

  await act(async () => release());
  const voted = await screen.findByRole("button", { name: "Take back Vote on Dark mode please" });
  expect(voted).toBeEnabled();
  expect(screen.getByRole("button", { name: "Back" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Done" })).toBeEnabled();
  expect(board.items[0]?.votes.app).toBe(2);
});
