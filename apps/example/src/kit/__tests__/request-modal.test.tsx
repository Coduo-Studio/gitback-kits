import type { GitbackResult } from "@gitback/core";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { TextInput } from "react-native";
import { MATCH_ROWS_TEST_ID, SKELETON_ROW_TEST_ID } from "../Look/MatchRows";
import { MATCH_DELAY_MS } from "../matches";
import { FAILURE_LINES } from "../posts";
import { ANSWERED_FAILURES, choosePhoto, modalToClose, press, serveScreenshotFiles, typeDetails, typeTitle } from "../test/acts";
import type { FakeClient } from "../test/fake-client";
import { openFeedback, openRequest } from "../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({ ...jest.requireActual("expo-image-manipulator"), ImageManipulator: { manipulate: jest.fn() } }));
jest.mock("expo-image-picker", () => ({ ...jest.requireActual("expo-image-picker"), launchImageLibraryAsync: jest.fn() }));

const TITLE = "Offline mode for the reading list";
const OFFLINE = "Read saved articles offline";
const DOWNLOAD = "Download the reading list";

const VOTE = `Vote on ${DOWNLOAD}, 6 Votes`;
const TAKE_BACK = `Take back Vote on ${DOWNLOAD}, 7 Votes`;

const asked = () => [
  { id: "D_offline", number: 11, title: OFFLINE, votes: { web: 10, app: 4 } },
  { id: "D_download", number: 12, title: DOWNLOAD, votes: { web: 5, app: 1 } },
  { id: "D_wifi", number: 13, title: "Sync the list only on Wi-Fi", votes: { web: 0, app: 1 } },
  { id: "D_sort", number: 14, title: "Sort the reading list", votes: { web: 0, app: 0 } },
];

const looking = () => screen.queryByLabelText("Looking for matches");
const button = (name: string) => screen.findByRole("button", { name });
const searchToSettle = () => act(async () => new Promise((resolve) => setTimeout(resolve, MATCH_DELAY_MS + 100)));

async function openWithMatches() {
  const kit = await openRequest();
  kit.board.items.push(...asked());
  await typeTitle(TITLE);
  await button(VOTE);
  return kit;
}

function holdNext<Op extends "feedback-matches" | "votes-post">(client: FakeClient["client"], operationId: Op) {
  const real = client[operationId] as (input: never) => Promise<GitbackResult<Op>>;
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const holding = async (input: never) => {
    client[operationId] = real as never;
    const answer = await real(input);
    await held;
    return answer;
  };
  client[operationId] = holding as never;
  return () => act(async () => release());
}

beforeEach(() => void serveScreenshotFiles());
afterEach(() => jest.restoreAllMocks());

test("MATCH-01 while I type a title I see three loading rows, then at most three posts that ask for it, above the title", async () => {
  const { board } = await openRequest();
  board.items.push(...asked());
  expect(looking()).toBeNull();
  await typeTitle(TITLE);

  expect(looking()).toBeOnTheScreen();
  expect(screen.getAllByTestId(SKELETON_ROW_TEST_ID)).toHaveLength(3);

  await button(VOTE);
  expect(looking()).toBeNull();
  const rows = within(screen.getByTestId(MATCH_ROWS_TEST_ID));
  expect(rows.getAllByRole("button").map((vote) => vote.props.accessibilityLabel)).toEqual([
    `Vote on ${OFFLINE}, 14 Votes`,
    VOTE,
    "Vote on Sync the list only on Wi-Fi, 1 Vote",
  ]);
  expect(rows.getByText("Vote 14")).toBeOnTheScreen();
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn.indexOf(OFFLINE)).toBeGreaterThan(-1);
  expect(drawn.indexOf(OFFLINE)).toBeLessThan(drawn.indexOf('"What would you like to do?"'));
  expect(board.posts).toEqual([]);
});

test("MATCH-01 one search goes out for the last text I typed, and the shown matches stay while the next search runs", async () => {
  const { board, client } = await openRequest();
  board.items.push(...asked());
  await typeTitle("Off");
  await typeTitle("Offline");
  await button(`Vote on ${OFFLINE}, 14 Votes`);
  expect(board.searches).toEqual(["Offline"]);

  const release = holdNext(client, "feedback-matches");
  await typeTitle("Offline download ");
  await searchToSettle();
  expect(board.searches).toEqual(["Offline", "Offline download"]);
  expect(looking()).toBeNull();
  expect(screen.getByRole("button", { name: `Vote on ${OFFLINE}, 14 Votes` })).toBeOnTheScreen();
  await release();
  expect(await button(VOTE)).toBeOnTheScreen();
});

test("MATCH-01 a late answer for an older title is ignored", async () => {
  const { board, client } = await openRequest();
  board.items.push(...asked());
  const releaseOld = holdNext(client, "feedback-matches");
  await typeTitle("Offline");
  await searchToSettle();
  await typeTitle("Download");
  await button(VOTE);
  await releaseOld();

  expect(screen.queryByText(OFFLINE)).toBeNull();
  expect(screen.getByRole("button", { name: VOTE })).toBeOnTheScreen();
});

test("MATCH-01 clearing the title takes the matches away, also after a failed send", async () => {
  const { board, user } = await openWithMatches();
  board.failures.set("feedback", ANSWERED_FAILURES["over the limit"]);
  await press(user, "Send");
  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES["over-limit"]);
  expect(screen.getByRole("button", { name: VOTE })).toBeEnabled();

  await typeTitle("");
  expect(screen.queryByTestId(MATCH_ROWS_TEST_ID)).toBeNull();
});

test("MATCH-01 with matches shown I can still send mine, as a feature request with details and a screenshot", async () => {
  const { board, user } = await openWithMatches();
  await typeDetails("I read on the subway.");
  await choosePhoto(user);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(screen.queryByTestId(MATCH_ROWS_TEST_ID)).toBeNull();
  expect(board.posts).toEqual([{ kind: "feature", title: TITLE, body: "I read on the subway.", screenshot: expect.any(Blob) }]);
});

test("MATCH-01 a search that fails shows no matches and no error, and Send still posts", async () => {
  const { board, user } = await openRequest();
  board.items.push(...asked());
  board.failures.set("feedback-matches", ANSWERED_FAILURES.offline);
  await typeTitle(TITLE);
  await waitFor(() => expect(looking()).toBeNull());

  expect(screen.queryByTestId(MATCH_ROWS_TEST_ID)).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  await press(user, "Send");
  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
});

test("MATCH-01 sending while the search is still waiting takes the loading rows away and never searches", async () => {
  const { board, user } = await openRequest();
  board.failures.set("feedback", ANSWERED_FAILURES.offline);
  await typeTitle(TITLE);
  await press(user, "Send");
  await screen.findByRole("alert");

  expect(looking()).toBeNull();
  await searchToSettle();
  expect(board.searches).toEqual([]);
});

test("VOTE-01 I Vote on a match and take it back, and Cancel reads Done while my Vote stays", async () => {
  const { board, user } = await openWithMatches();
  await press(user, VOTE);

  expect(await button(TAKE_BACK)).toBeOnTheScreen();
  expect(screen.getByText("Voted 7")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  expect(screen.getByRole("button", { name: "Done" })).toBeOnTheScreen();
  expect([...board.voted]).toEqual(["D_download"]);

  await press(user, TAKE_BACK);
  expect(await button(VOTE)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
  expect([...board.voted]).toEqual([]);
  expect(board.posts).toEqual([]);
});

test("VOTE-01 a Vote counts at once, and returns to its old state when the call fails", async () => {
  const { board, client, user } = await openWithMatches();
  board.failures.set("votes-post", ANSWERED_FAILURES.offline);
  const release = holdNext(client, "votes-post");
  await press(user, VOTE);
  expect(screen.getByRole("button", { name: TAKE_BACK })).toBeOnTheScreen();

  await release();
  expect(screen.getByRole("button", { name: VOTE })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
  expect([...board.voted]).toEqual([]);
});

test("VOTE-01 a Vote that cannot be taken back stays", async () => {
  const { board, user } = await openWithMatches();
  await press(user, VOTE);
  await button(TAKE_BACK);
  board.failures.set("votes-delete", ANSWERED_FAILURES.offline);
  await press(user, TAKE_BACK);

  expect(await button(TAKE_BACK)).toBeOnTheScreen();
  expect([...board.voted]).toEqual(["D_download"]);
});

test("VOTE-01 a search answered with the count from before my Vote does not undo the count", async () => {
  const { client, user } = await openWithMatches();
  const release = holdNext(client, "feedback-matches");
  await typeTitle("Download");
  await searchToSettle();
  await press(user, VOTE);
  await button(TAKE_BACK);
  await release();

  await waitFor(() => expect(screen.queryByText(OFFLINE)).toBeNull());
  expect(screen.getByRole("button", { name: TAKE_BACK })).toBeOnTheScreen();
});

test("VOTE-01 after I reopen the modal, a second Vote on the same post counts once", async () => {
  const { user } = await openWithMatches();
  await press(user, VOTE);
  await button(TAKE_BACK);
  await press(user, "Done");
  await modalToClose();

  await press(user, "Request a feature");
  await typeTitle(TITLE);
  await user.press(await button(`Vote on ${DOWNLOAD}, 7 Votes`));
  expect(await button(TAKE_BACK)).toBeOnTheScreen();
});

test("PRIV-01 on an unpublished Board Request a feature shows no matches and still posts", async () => {
  const { board, user } = await openRequest();
  board.items.push(...asked());
  board.published = false;
  await typeTitle(TITLE);
  await waitFor(() => expect(board.searches).toEqual([TITLE]));
  await waitFor(() => expect(looking()).toBeNull());

  expect(screen.queryByTestId(MATCH_ROWS_TEST_ID)).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  await press(user, "Send");
  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(board.posts).toEqual([{ kind: "feature", title: TITLE }]);
});

test("REQ-01 I request a feature with a title and see it posted", async () => {
  const { board, user } = await openRequest();
  expect(screen.getByRole("header", { name: "Request a feature" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  await typeTitle(TITLE);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Posted" })).toBeOnTheScreen();
  expect(board.posts).toEqual([{ kind: "feature", title: TITLE }]);
});

test("REQ-01 Return in the title moves to the details and does not send", async () => {
  const { board } = await openRequest();
  await typeTitle(TITLE);
  const focus = jest.spyOn(TextInput.prototype, "focus");
  await fireEvent(screen.getByLabelText("Title"), "submitEditing");

  expect(focus.mock.contexts).toEqual([expect.objectContaining({ props: expect.objectContaining({ accessibilityLabel: "Details" }) })]);
  expect(board.posts).toEqual([]);
});

test("Send feedback never searches for matches", async () => {
  const { board } = await openFeedback();
  await typeTitle(TITLE);
  await searchToSettle();

  expect(screen.queryByTestId(MATCH_ROWS_TEST_ID)).toBeNull();
  expect(board.searches).toEqual([]);
});
