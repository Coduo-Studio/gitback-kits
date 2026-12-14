import { act, fireEvent, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { FAILURE_LINES } from "../failures";
import { SEARCH_PAUSE_MS } from "../FeedbackSheet";
import { itemLink } from "../../test/fake-client";
import { openFeedback } from "../../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));

const typeFeedback = (text: string) => fireEvent.changeText(screen.getByLabelText("Your feedback"), text);

test("POST-01 I post feedback and see the new item", async () => {
  const { board, user } = await openFeedback();
  await typeFeedback("Dark mode for the reader\nThe white page hurts at night.");
  await user.press(screen.getByRole("button", { name: "Post as new" }));

  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(screen.getByText("Dark mode for the reader")).toBeOnTheScreen();
  expect(board.posts).toEqual([{ title: "Dark mode for the reader", body: "The white page hurts at night." }]);
});

test("POST-01 the posted view links to the new item on the Board", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const { user } = await openFeedback();
  await typeFeedback("Dark mode for the reader");
  await user.press(screen.getByRole("button", { name: "Post as new" }));

  await user.press(await screen.findByRole("link", { name: "Open on the Board" }));
  expect(openURL).toHaveBeenCalledWith(itemLink("D_1"));
});

test("MATCH-01 I type and see matching feedback with its Vote count after a short pause", async () => {
  const { board } = await openFeedback();
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 3, app: 2 } });
  await typeFeedback("dark theme");

  expect(board.searches).toEqual([]);
  expect(await screen.findByText("Already asked")).toBeOnTheScreen();
  expect(screen.getByText("Dark mode please")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Vote on Dark mode please" })).toHaveTextContent("Vote 5");
  expect(board.searches).toEqual(["dark theme"]);
});

test("VOTE-01 I Vote on a match and take it back", async () => {
  const { board, user } = await openFeedback();
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 0, app: 1 } });
  await typeFeedback("dark mode");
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
});

test("PRIV-01 on a posts-only Board I see no matches and no Vote control, and can still post", async () => {
  const { board, user } = await openFeedback();
  board.published = false;
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 0, app: 1 } });
  await typeFeedback("dark mode");
  await act(() => new Promise((resolve) => setTimeout(resolve, SEARCH_PAUSE_MS * 2)));

  expect(board.searches).toEqual(["dark mode"]);
  expect(screen.queryByText("Already asked")).toBeNull();
  expect(screen.queryByText("Dark mode please")).toBeNull();
  expect(screen.queryByRole("button", { name: /Vote/ })).toBeNull();

  await typeFeedback("dark mode again");
  await user.press(screen.getByRole("button", { name: "Post as new" }));
  expect(await screen.findByText("Posted")).toBeOnTheScreen();
  expect(board.searches).toEqual(["dark mode"]);
});

const postFailures = [
  ["rate limited", { kind: "capped", status: 429, message: "cap" }, FAILURE_LINES["rate-limited"]],
  ["the key is wrong", { kind: "unauthorized", status: 401, message: "Unknown key" }, "This app's Gitback key isn't valid."],
  ["network", { kind: "network", status: null, message: "TypeError: Network request failed" }, FAILURE_LINES.network],
  ["the install id cannot be read", { kind: "storage", status: null, message: "Error: Keychain locked" }, FAILURE_LINES.storage],
] as const;

test.each(postFailures)("POST-01 posting feedback when %s shows one line and keeps the text", async (_name, failure, line) => {
  const { board, user } = await openFeedback();
  board.failures.set("feedback", failure);
  await typeFeedback("Dark mode");
  await user.press(screen.getByRole("button", { name: "Post as new" }));

  expect(await screen.findByText(line)).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("Dark mode");
  expect(screen.getByRole("button", { name: "Post as new" })).toBeEnabled();
});

test("VOTE-01 a Vote when the install id cannot be read shows the storage line", async () => {
  const { board, user } = await openFeedback();
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 0, app: 1 } });
  await typeFeedback("dark mode");
  const vote = await screen.findByRole("button", { name: "Vote on Dark mode please" });
  board.failures.set("votes-post", { kind: "storage", status: null, message: "Error: Keychain locked" });
  await user.press(vote);

  expect(await screen.findByText(FAILURE_LINES.storage)).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
});

test("POST-01 held for review on a feedback post shows one line and keeps the text", async () => {
  const { board, user } = await openFeedback();
  board.nextStatus = "held";
  await typeFeedback("Dark mode");
  await user.press(screen.getByRole("button", { name: "Post as new" }));

  expect(await screen.findByText(FAILURE_LINES["held-for-review"])).toBeOnTheScreen();
  expect(screen.queryByText("Posted")).toBeNull();
  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("Dark mode");
});

test("MATCH-01 Feedback turned off while searching shows one line and keeps the text", async () => {
  const { board } = await openFeedback();
  board.failures.set("feedback-matches", { kind: "feedback-off", status: 404, message: "Feedback Module is off" });
  await typeFeedback("dark mode");

  expect(await screen.findByText(FAILURE_LINES["feedback-off"])).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("dark mode");
});

test("POST-01 posting on a Board that is no longer claimed shows the Board isn't available line, keeps the text and the matches", async () => {
  const { board, user } = await openFeedback();
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 0, app: 1 } });
  board.failures.set("feedback", { kind: "unclaimed", status: 403, message: "Board is no longer claimed" });
  await typeFeedback("dark mode");
  await screen.findByRole("button", { name: "Vote on Dark mode please" });
  await user.press(screen.getByRole("button", { name: "Post as new" }));

  expect(await screen.findByText(FAILURE_LINES["board-unavailable"])).toBeOnTheScreen();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("dark mode");
  expect(screen.getByRole("button", { name: "Vote on Dark mode please" })).toBeOnTheScreen();
  expect(board.posts).toEqual([]);
});

test("POST-01 posting when Gitback answers with an error it does not document shows the server line and keeps the text", async () => {
  const { board, user } = await openFeedback();
  board.failures.set("feedback", { kind: "server", status: 500, message: "Internal Server Error" });
  await typeFeedback("Dark mode");
  await user.press(screen.getByRole("button", { name: "Post as new" }));

  expect(await screen.findByText("Gitback had a problem. Try again in a little while.")).toBeOnTheScreen();
  expect(screen.queryByText(FAILURE_LINES.network)).toBeNull();
  expect(screen.getByLabelText("Your feedback")).toHaveDisplayValue("Dark mode");
});

test("VOTE-01 a Vote on an item that left the Board says so, not that Feedback is off", async () => {
  const { board, user } = await openFeedback();
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 0, app: 1 } });
  await typeFeedback("dark mode");
  const vote = await screen.findByRole("button", { name: "Vote on Dark mode please" });
  board.items.length = 0;
  await user.press(vote);

  expect(await screen.findByText("This item is no longer on the Board.")).toBeOnTheScreen();
  expect(screen.queryByText(FAILURE_LINES["feedback-off"])).toBeNull();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
});

test("PRIV-01 a Vote refused because the Board is not published switches the sheet to posts-only, and posting still works", async () => {
  const { board, user } = await openFeedback();
  board.items.push({ id: "D_9", number: 9, title: "Dark mode please", votes: { web: 0, app: 1 } });
  await typeFeedback("dark mode");
  const vote = await screen.findByRole("button", { name: "Vote on Dark mode please" });
  board.published = false;
  await user.press(vote);

  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  expect(screen.queryByText("Already asked")).toBeNull();
  expect(screen.queryByRole("button", { name: /Vote/ })).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();

  await typeFeedback("dark mode again");
  await act(() => new Promise((resolve) => setTimeout(resolve, SEARCH_PAUSE_MS * 2)));
  expect(board.searches).toEqual(["dark mode"]);
  await user.press(screen.getByRole("button", { name: "Post as new" }));
  expect(await screen.findByText("Posted")).toBeOnTheScreen();
});
