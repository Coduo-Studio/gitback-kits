import { MAX_TITLE_LENGTH } from "@gitback/core";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFakeClient, SAMPLE_MATCHES, type NextAnswer } from "./fake-client";
import { FeedbackDialog, MAX_DETAILS_LENGTH } from "./feedback-dialog";
import { SEARCH_DELAY_MS } from "./matches";
import type { KitMatch, PostAnswer } from "./client";

const EXPORT_IDEA = "Export a board to CSV file";
const EXPORT_DETAILS = "I send it to people outside the team.";
const BUG_TITLE = "Dragged card jumps back";
const BUG_DETAILS = "Dragging a card to another column puts it back after a second.";

function png(name = "shot.png", bytes = 10) {
  return new File([new Uint8Array(bytes)], name, { type: "image/png" });
}

function gif() {
  return new File([new Uint8Array(4)], "a.gif", { type: "image/gif" });
}

function renderFeedback({
  matches = () => [] as KitMatch[],
  nextAnswer = "sent" as NextAnswer,
}: { matches?: (title: string) => KitMatch[]; nextAnswer?: NextAnswer } = {}) {
  const client = createFakeClient({ matches });
  client.nextAnswer = nextAnswer;
  const calls = {
    findMatches: vi.spyOn(client, "findMatches"),
    vote: vi.spyOn(client, "vote"),
    removeVote: vi.spyOn(client, "removeVote"),
    post: vi.spyOn(client, "post"),
  };
  const onOpenChange = vi.fn();
  const advanceTimers = (ms: number) => void (vi.isFakeTimers() && vi.advanceTimersByTime(ms));
  const user = userEvent.setup({ applyAccept: false, advanceTimers });
  const view = render(
    <FeedbackDialog open onOpenChange={onOpenChange} client={client} appVersion="1.4.2" os="macOS 27.2" />,
  );
  return { client, calls, onOpenChange, user, view };
}

function pending<T>() {
  let answer!: (value: T) => void;
  let refuse!: (cause: Error) => void;
  const promise = new Promise<T>((resolve, reject) => {
    answer = resolve;
    refuse = reject;
  });
  return { promise, answer, refuse };
}

async function settle(resolve: () => void) {
  await act(async () => {
    resolve();
    await new Promise((done) => setTimeout(done, 0));
  });
}

async function pasteFile(user: UserEvent, copied: File | File[], text = "", into = title()) {
  await user.click(into);
  const types = text ? ["text/plain", "Files"] : ["Files"];
  await user.paste({ files: [copied].flat(), items: [], types, getData: () => text } as unknown as DataTransfer);
}

const fileDrag = (...files: File[]) => ({ dataTransfer: { types: ["Files"], files } });
const textDrag = { dataTransfer: { types: ["text/plain"], files: [] } };

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const title = () => screen.getByRole("textbox", { name: "Title" });
const details = () => screen.getByRole("textbox", { name: "Details, optional" });
const send = () => screen.getByRole("button", { name: "Send" });

describe("Feedback & Bugs", () => {
  test("WEB-01 each tab changes the placeholder and keeps my text, and the post carries the chosen type", async () => {
    const { user, calls } = renderFeedback();
    expect(screen.getByRole("button", { name: "Feature", pressed: true })).toBeInTheDocument();
    expect(title()).toHaveAttribute("placeholder", "What would you like to do?");
    await user.type(title(), "Cards jump back");

    await user.click(screen.getByRole("button", { name: "Bug" }));
    expect(title()).toHaveAttribute("placeholder", "What went wrong?");
    await user.click(screen.getByRole("button", { name: "Feedback" }));
    expect(title()).toHaveAttribute("placeholder", "What is on your mind?");
    expect(title()).toHaveValue("Cards jump back");

    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feedback sent" })).toBeInTheDocument();
    expect(calls.post).toHaveBeenCalledWith({ type: "feedback", title: "Cards jump back" });
  });

  test.each([
    ["Feature", "Feature request sent", { type: "feature" }],
    ["Bug", "Bug report sent", { type: "bug", appVersion: "1.4.2", os: "macOS 27.2" }],
    ["Feedback", "Feedback sent", { type: "feedback" }],
  ])("WEB-01 the %s tab sends the title, details and image, with the app version and OS for a bug only", async (tab, sentTitle, only) => {
    const { user, calls } = renderFeedback();
    const shot = png();
    await user.click(screen.getByRole("button", { name: tab }));
    await user.type(title(), "  Something ");
    await user.type(details(), " First line{Enter}second line ");
    await user.upload(screen.getByLabelText("Image"), shot);
    await user.click(send());
    expect(await screen.findByRole("heading", { name: sentTitle })).toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ ...only, title: "Something", details: "First line\nsecond line", image: shot }]]);
  });

  test("WEB-01 the app version and OS show only for Bug", async () => {
    const { user, calls } = renderFeedback();
    expect(screen.queryByText("v1.4.2 · macOS 27.2")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bug" }));
    expect(screen.getByText("v1.4.2 · macOS 27.2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Feedback" }));
    expect(screen.queryByText("v1.4.2 · macOS 27.2")).not.toBeInTheDocument();
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-01 Enter in the title moves to the details and sends nothing", async () => {
    const { user, calls } = renderFeedback();
    await user.type(title(), "Dark mode{Enter}");
    expect(details()).toHaveFocus();
    await user.keyboard("At night");
    expect(title()).toHaveValue("Dark mode");
    expect(details()).toHaveValue("At night");
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-01 the Enter that confirms a composed word in Safari stays in the title", async () => {
    const { user, calls } = renderFeedback();
    await user.type(title(), "ダーク");
    /* eslint-disable-next-line lessons/web-test-acts-through-user-event -- user-event follows this keydown with a keypress that sends the form; Safari sends none */
    const leftToTheBrowser = fireEvent.keyDown(title(), { key: "Enter", keyCode: 229, isComposing: false });
    expect(title()).toHaveFocus();
    expect(leftToTheBrowser).toBe(true);
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-01 Send needs a title only, and a post without details carries none", async () => {
    const { user, calls } = renderFeedback();
    await user.type(details(), "Only details");
    expect(send()).toBeDisabled();
    await user.type(title(), "  ");
    expect(send()).toBeDisabled();
    await user.clear(details());
    await user.type(title(), "Dark mode");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", title: "Dark mode" }]]);
  });

  test.each(["Feature", "Bug", "Feedback"])("WEB-01 for %s typing stops at the longest title and details", async (tab) => {
    const { user, calls } = renderFeedback();
    await user.click(screen.getByRole("button", { name: tab }));
    await user.click(title());
    await user.paste("t".repeat(MAX_TITLE_LENGTH - 1));
    await user.type(title(), "tt");
    await user.click(details());
    await user.paste("d".repeat(MAX_DETAILS_LENGTH - 1));
    await user.type(details(), "dd");
    await user.click(send());
    await screen.findByText(/sent$/);
    expect(calls.post).toHaveBeenCalledWith(
      expect.objectContaining({ title: "t".repeat(MAX_TITLE_LENGTH), details: "d".repeat(MAX_DETAILS_LENGTH) }),
    );
  });

  test("WEB-02 an image from the file picker shows as a thumbnail, can be replaced, and is sent", async () => {
    const { user, calls } = renderFeedback();
    expect(screen.getByText("Add image")).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Image"), png("first.png"));
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    expect(screen.getByText("Replace image")).toBeInTheDocument();

    const second = png("second.png", 20);
    await user.upload(screen.getByLabelText("Image"), second);
    expect(screen.getAllByRole("img", { name: "Attached image" })).toHaveLength(1);

    await user.type(title(), "See the picture");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", title: "See the picture", image: second });
  });

  test("WEB-02 a pasted image shows as a thumbnail and is sent with a bug", async () => {
    const { user, calls } = renderFeedback();
    await user.click(screen.getByRole("button", { name: "Bug" }));
    const shot = png();
    await pasteFile(user, shot);
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    await user.type(title(), BUG_TITLE);
    await user.click(send());
    await screen.findByRole("heading", { name: "Bug report sent" });
    expect(calls.post).toHaveBeenCalledWith(expect.objectContaining({ type: "bug", image: shot }));
  });

  test("WEB-02 pasting text that comes with a picture of it keeps the text and attaches nothing", async () => {
    const { user, calls } = renderFeedback();
    await pasteFile(user, png(), "Q3 total 1200");
    expect.soft(title()).toHaveValue("Q3 total 1200");
    expect.soft(screen.queryByRole("img", { name: "Attached image" })).not.toBeInTheDocument();
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", title: "Q3 total 1200" });
  });

  test.each([
    ["one file", ["screenshot.png"]],
    ["two files", ["screenshot.png", "second.png"]],
  ])("WEB-02 pasting %s copied in Finder, which come with their names as text, attaches the first and types nothing", async (_, names) => {
    const { user, calls } = renderFeedback();
    const files = names.map((name) => new File([new Uint8Array(4)], name, { type: "image/png" }));
    await pasteFile(user, files, names.join("\n"));
    expect.soft(title()).toHaveValue("");
    expect.soft(screen.queryByRole("img", { name: "Attached image" })).toBeInTheDocument();
    await user.type(title(), "See the picture");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", title: "See the picture", image: files[0] });
  });

  test("WEB-02 an image pasted into the details is attached", async () => {
    const { user, calls } = renderFeedback();
    await pasteFile(user, png(), "", details());
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    expect(details()).toHaveValue("");
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-02 dragged text is left to the browser and never shows Drop image", () => {
    const { calls } = renderFeedback();
    const dragOverWasLeftAlone = fireEvent.dragOver(title(), textDrag);
    expect.soft(screen.queryByText("Drop image")).not.toBeInTheDocument();
    const dropWasLeftAlone = fireEvent.drop(title(), textDrag);
    expect({ dragOverWasLeftAlone, dropWasLeftAlone }).toEqual({ dragOverWasLeftAlone: true, dropWasLeftAlone: true });
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-02 a dropped image shows as a thumbnail and is sent with feedback, and Drop image shows while dragging", async () => {
    const { user, calls } = renderFeedback();
    await user.click(screen.getByRole("button", { name: "Feedback" }));
    const shot = new File([new Uint8Array(4)], "photo.jpg", { type: "image/jpeg" });
    fireEvent.dragOver(title(), fileDrag());
    expect(screen.getByText("Drop image")).toBeInTheDocument();
    fireEvent.drop(title(), fileDrag(shot));
    expect(screen.queryByText("Drop image")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    await user.type(title(), "Nice photo view");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feedback sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feedback", title: "Nice photo view", image: shot });
  });

  test("WEB-02 a removed image is not sent", async () => {
    const { user, calls } = renderFeedback();
    await user.upload(screen.getByLabelText("Image"), png());
    await user.click(screen.getByRole("button", { name: "Remove image" }));
    expect(screen.queryByRole("img", { name: "Attached image" })).not.toBeInTheDocument();
    expect(screen.getByText("Add image")).toBeInTheDocument();
    await user.type(title(), "No picture");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", title: "No picture" });
  });

  test("WEB-02 closing the dialog frees the thumbnail of a replaced image and of the attached one", async () => {
    const created = vi.spyOn(URL, "createObjectURL");
    const revoked = vi.spyOn(URL, "revokeObjectURL");
    const { user, client, calls, view } = renderFeedback();
    await user.upload(screen.getByLabelText("Image"), png("first.png"));
    await user.upload(screen.getByLabelText("Image"), png("second.png", 20));
    const [first, second] = created.mock.results.map((result) => result.value as string);
    expect(revoked.mock.calls).toEqual([[first]]);

    view.rerender(<FeedbackDialog open={false} onOpenChange={vi.fn()} client={client} appVersion="1.4.2" os="macOS 27.2" />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(revoked.mock.calls).toEqual([[first], [second]]);
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-02 Remove image also clears the line about a refused image", async () => {
    const { user, calls } = renderFeedback();
    await user.upload(screen.getByLabelText("Image"), png());
    await user.upload(screen.getByLabelText("Image"), gif());
    expect(screen.getByRole("alert")).toHaveTextContent("Use a PNG or JPEG under 5 MB.");
    await user.click(screen.getByRole("button", { name: "Remove image" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.type(title(), "No picture");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", title: "No picture" });
  });

  describe.each([
    ["a GIF", gif()],
    ["a PNG over 5 MB", png("big.png", 5 * 1024 * 1024 + 1)],
  ])("WEB-02 %s", (_, file) => {
    test.each([
      ["picked", (user: UserEvent) => user.upload(screen.getByLabelText("Image"), file)],
      ["pasted", (user: UserEvent) => pasteFile(user, file)],
      ["dropped", async () => fireEvent.drop(title(), fileDrag(file))],
    ])("%s shows one line and is not attached", async (_, give) => {
      const { user, calls } = renderFeedback();
      await give(user);
      expect(screen.getAllByRole("alert")).toHaveLength(1);
      expect(screen.getByRole("alert")).toHaveTextContent("Use a PNG or JPEG under 5 MB.");
      expect(screen.queryByRole("img", { name: "Attached image" })).not.toBeInTheDocument();
      await user.type(title(), "Text");
      await user.click(send());
      await screen.findByRole("heading", { name: "Feature request sent" });
      expect(calls.post).toHaveBeenCalledWith({ type: "feature", title: "Text" });
    });
  });

  test("WEB-06 sent shows the post's title with a link to it, and Done closes", async () => {
    const { user, calls, onOpenChange } = renderFeedback();
    await user.type(title(), "Hello");
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View post" })).toHaveAttribute("href", "https://gitback.us");
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", title: "Hello" }]]);
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test("WEB-06 held shows the post's title, its line and no link", async () => {
    const { user, calls } = renderFeedback({ nextAnswer: "held" });
    await user.type(title(), EXPORT_IDEA);
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(screen.getByText("It will be public once the team approves it.")).toBeInTheDocument();
    expect(screen.getByText(EXPORT_IDEA)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View post" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", title: EXPORT_IDEA }]]);
  });

  test("WEB-06 a sent post without a link shows no View post", async () => {
    const { user, calls } = renderFeedback();
    calls.post.mockResolvedValueOnce({ kind: "written", id: "post-1" });
    await user.type(title(), "Hello");
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", title: "Hello" }]]);
  });

  test("WEB-06 a failed send keeps the type, title, details and image, and Try again sends them", async () => {
    const { user, calls, client } = renderFeedback({ nextAnswer: "failed" });
    const shot = png();
    await user.click(screen.getByRole("button", { name: "Bug" }));
    await user.type(title(), BUG_TITLE);
    await user.type(details(), BUG_DETAILS);
    await user.upload(screen.getByLabelText("Image"), shot);
    await user.click(send());

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send. Try again.");
    expect(screen.getByRole("button", { name: "Bug", pressed: true })).toBeInTheDocument();
    expect(title()).toHaveValue(BUG_TITLE);
    expect(details()).toHaveValue(BUG_DETAILS);
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();

    client.nextAnswer = "sent";
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Bug report sent" })).toBeInTheDocument();
    const sent = { type: "bug", title: BUG_TITLE, details: BUG_DETAILS, image: shot, appVersion: "1.4.2", os: "macOS 27.2" };
    expect(calls.post).toHaveBeenNthCalledWith(1, sent);
    expect(calls.post).toHaveBeenNthCalledWith(2, sent);
  });

  test("WEB-06 a dropped post keeps everything and says to reword it", async () => {
    const { user, calls } = renderFeedback({ nextAnswer: "dropped" });
    const shot = png();
    await user.click(screen.getByRole("button", { name: "Feedback" }));
    await user.type(title(), "Rude words");
    await user.type(details(), "More of them");
    await user.upload(screen.getByLabelText("Image"), shot);
    await user.click(send());

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send this. Try rewording it.");
    expect(screen.getByRole("button", { name: "Feedback", pressed: true })).toBeInTheDocument();
    expect(title()).toHaveValue("Rude words");
    expect(details()).toHaveValue("More of them");
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Feedback sent" })).not.toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feedback", title: "Rude words", details: "More of them", image: shot }]]);
  });

  test("WEB-06 while a send is in flight the type, title, details and image stay as they were sent", async () => {
    const { user, calls } = renderFeedback();
    const shot = png();
    const answer = pending<PostAnswer>();
    calls.post.mockReturnValueOnce(answer.promise);
    await user.type(title(), "Hello");
    await user.type(details(), "World");
    await user.upload(screen.getByLabelText("Image"), shot);
    await user.click(send());

    await user.click(screen.getByRole("button", { name: "Bug" }));
    await user.type(title(), " again");
    await user.type(details(), " again");
    await user.click(screen.getByRole("button", { name: "Remove image" }));
    fireEvent.dragOver(title(), fileDrag());
    expect.soft(screen.queryByText("Drop image")).not.toBeInTheDocument();
    fireEvent.drop(title(), fileDrag(gif()));
    await pasteFile(user, gif());
    await user.upload(screen.getByLabelText("Image"), gif());

    expect.soft(screen.getByRole("button", { name: "Feature", pressed: true })).toBeInTheDocument();
    expect.soft(title()).toHaveValue("Hello");
    expect.soft(details()).toHaveValue("World");
    expect.soft(screen.queryByRole("img", { name: "Attached image" })).toBeInTheDocument();
    expect.soft(screen.queryByRole("alert")).not.toBeInTheDocument();

    await settle(() => answer.answer({ kind: "held", id: "post-1" }));
    expect(screen.getByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", title: "Hello", details: "World", image: shot }]]);
  });

  test("WEB-06 after a failed send I can edit the draft again", async () => {
    const { user, calls, client } = renderFeedback({ nextAnswer: "failed" });
    await user.type(title(), "Hello");
    await user.click(send());
    await screen.findByRole("alert");
    await user.type(title(), " again");
    await user.click(screen.getByRole("button", { name: "Bug" }));
    expect(title()).toHaveValue("Hello again");
    expect(screen.getByRole("button", { name: "Bug", pressed: true })).toBeInTheDocument();
    client.nextAnswer = "sent";
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { name: "Bug report sent" });
    expect(calls.post).toHaveBeenLastCalledWith({ type: "bug", title: "Hello again", appVersion: "1.4.2", os: "macOS 27.2" });
  });

  test("WEB-06 the line about a dropped post goes away when I send new text", async () => {
    const { user, calls } = renderFeedback({ nextAnswer: "dropped" });
    await user.type(title(), "Rude words");
    await user.click(send());
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send this. Try rewording it.");
    await user.clear(title());
    await user.type(title(), "Kind words");
    calls.post.mockReturnValueOnce(pending<PostAnswer>().promise);
    await user.click(send());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(calls.post).toHaveBeenLastCalledWith({ type: "feature", title: "Kind words" });
  });

  test("WEB-06 while a post is sending, Escape, Close and Cancel keep the dialog open, and it shows the sent post", async () => {
    const { user, calls, onOpenChange } = renderFeedback();
    const sending = pending<PostAnswer>();
    calls.post.mockReturnValueOnce(sending.promise);
    await user.type(title(), "Dark mode");
    await user.click(send());
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).not.toHaveBeenCalled();
    await settle(() => sending.answer({ kind: "written", id: "post-1" }));
    expect(screen.getByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(calls.post).toHaveBeenCalledExactlyOnceWith({ type: "feature", title: "Dark mode" });
  });

  test("WEB-06 the dialog follows the part of the page the keyboard leaves visible", async () => {
    const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0, scale: 1 });
    vi.stubGlobal("visualViewport", viewport);
    const { calls } = renderFeedback();
    const visible = () => ["--visible-height", "--visible-top"].map((name) => screen.getByRole("dialog").style.getPropertyValue(name));
    expect(visible()).toEqual(["800px", "0px"]);
    act(() => {
      Object.assign(viewport, { height: 410, offsetTop: 60 });
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(visible()).toEqual(["410px", "60px"]);
    act(() => {
      Object.assign(viewport, { height: 200, offsetTop: 90, scale: 2 });
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(visible()).toEqual(["", ""]);
    expect(calls.post).not.toHaveBeenCalled();
  });
});

const matchesHeading = () => screen.queryByRole("heading", { name: "Someone asked this already" });
const spinner = () => screen.queryByRole("status", { name: "Looking for matches" });
const rowButton = (matchTitle: string) => screen.getByRole("button", { name: new RegExp(`Vote on ${matchTitle},`) });
const csvButton = () => rowButton("Export a board to CSV");
const [CSV, SPREADSHEET] = SAMPLE_MATCHES as [KitMatch, KitMatch];

async function typeAndFind(user: UserEvent, typed = EXPORT_IDEA) {
  await user.type(title(), typed);
  await screen.findByRole("heading", { name: "Someone asked this already" });
}

describe("matches while typing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("jest", { advanceTimersByTime: vi.advanceTimersByTime.bind(vi) });
  });
  afterEach(() => vi.useRealTimers());

  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  test("WEB-03 a title under 3 characters is never searched, and one with 3 is", async () => {
    const { user, calls } = renderFeedback();
    await user.type(title(), " ex ");
    await wait(SEARCH_DELAY_MS * 2);
    expect(calls.findMatches).not.toHaveBeenCalled();
    await user.type(title(), "{Backspace}p");
    await wait(SEARCH_DELAY_MS);
    expect(calls.findMatches.mock.calls).toEqual([["exp"]]);
  });

  test("WEB-03 there is one search, 300 ms after the last key", async () => {
    const { user, calls } = renderFeedback();
    await user.type(title(), "Expor");
    await wait(299);
    await user.type(title(), "t");
    await wait(299);
    expect(calls.findMatches).not.toHaveBeenCalled();
    await wait(1);
    expect(calls.findMatches.mock.calls).toEqual([["Export"]]);
    await user.type(title(), " ");
    await wait(SEARCH_DELAY_MS * 2);
    expect(calls.findMatches).toHaveBeenCalledTimes(1);
  });

  test("WEB-03 the spinner shows while the first search runs, and a later search keeps the list until its answer", async () => {
    const { user, calls } = renderFeedback();
    const first = pending<KitMatch[]>();
    const second = pending<KitMatch[]>();
    calls.findMatches.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await user.type(title(), "Export");
    expect(spinner()).not.toBeInTheDocument();
    await wait(SEARCH_DELAY_MS);
    expect(spinner()).toBeInTheDocument();
    first.answer([CSV]);
    await wait(0);
    expect(spinner()).not.toBeInTheDocument();
    expect(csvButton()).toHaveTextContent("Vote 14");

    await user.type(title(), " all");
    await wait(SEARCH_DELAY_MS);
    expect(calls.findMatches).toHaveBeenCalledTimes(2);
    expect(spinner()).not.toBeInTheDocument();
    expect(csvButton()).toBeInTheDocument();
    second.answer([SPREADSHEET]);
    await wait(0);
    expect(screen.queryByText(CSV.title)).not.toBeInTheDocument();
    expect(screen.getByText(SPREADSHEET.title)).toBeInTheDocument();
  });

  test.each(["Bug", "Feedback"])("WEB-03 %s is never searched, and switching to Feature searches the title already typed", async (tab) => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await user.click(screen.getByRole("button", { name: tab }));
    await user.type(title(), EXPORT_IDEA);
    await wait(SEARCH_DELAY_MS * 2);
    expect(calls.findMatches).not.toHaveBeenCalled();
    expect(matchesHeading()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Feature" }));
    await wait(SEARCH_DELAY_MS);
    expect(calls.findMatches.mock.calls).toEqual([[EXPORT_IDEA]]);
    expect(matchesHeading()).toBeInTheDocument();
  });

  test("WEB-03 leaving Feature before the search starts stops it", async () => {
    const { user, calls } = renderFeedback();
    await user.type(title(), EXPORT_IDEA);
    await user.click(screen.getByRole("button", { name: "Bug" }));
    await wait(SEARCH_DELAY_MS * 2);
    expect(calls.findMatches).not.toHaveBeenCalled();
  });

  test("WEB-03 an answer to an older title never replaces a newer one", async () => {
    const { user, calls } = renderFeedback();
    const older = pending<KitMatch[]>();
    const newer = pending<KitMatch[]>();
    calls.findMatches.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    await user.type(title(), "Export");
    await wait(SEARCH_DELAY_MS);
    await user.type(title(), " all");
    await wait(SEARCH_DELAY_MS);
    newer.answer([SPREADSHEET]);
    await wait(0);
    older.answer([CSV]);
    await wait(0);
    expect(screen.getByText(SPREADSHEET.title)).toBeInTheDocument();
    expect(screen.queryByText(CSV.title)).not.toBeInTheDocument();
    expect(calls.findMatches.mock.calls).toEqual([["Export"], ["Export all"]]);
  });

  test("WEB-03 an answer that comes after I shorten the title to nothing shows nothing", async () => {
    const { user, calls } = renderFeedback();
    const answer = pending<KitMatch[]>();
    calls.findMatches.mockReturnValueOnce(answer.promise);
    await user.type(title(), "Export");
    await wait(SEARCH_DELAY_MS);
    await user.clear(title());
    expect(spinner()).not.toBeInTheDocument();
    answer.answer([CSV]);
    await wait(0);
    expect(matchesHeading()).not.toBeInTheDocument();
    expect(calls.findMatches).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["before its Vote is counted", 14],
    ["after its Vote is counted", 15],
  ])("WEB-03 a Vote cast while a search runs keeps its count when the search answers %s", async (_, votesInAnswer) => {
    const { user, calls } = renderFeedback();
    const search = pending<KitMatch[]>();
    const vote = pending<number>();
    calls.findMatches.mockResolvedValueOnce([CSV]).mockReturnValueOnce(search.promise);
    calls.vote.mockReturnValueOnce(vote.promise);
    await user.type(title(), "Export");
    await wait(SEARCH_DELAY_MS);
    await user.type(title(), " all");
    await wait(SEARCH_DELAY_MS);
    await user.click(csvButton());
    expect(csvButton()).toHaveTextContent("Voted 15");
    search.answer([{ ...CSV, votes: votesInAnswer }]);
    await wait(0);
    expect(csvButton()).toHaveTextContent("Voted 15");
    vote.answer(15);
    await wait(0);
    expect(csvButton()).toHaveTextContent("Voted 15");
    expect(calls.vote.mock.calls).toEqual([["export-csv"]]);
  });

  const emptyAnswers: [string, () => Promise<KitMatch[]>][] = [
    ["finds none", async () => []],
    ["fails", async () => Promise.reject(new Error("offline"))],
  ];
  test.each(emptyAnswers)("WEB-03 when the search %s nothing shows, also in place of an earlier list", async (_, answer) => {
    const { user, calls } = renderFeedback();
    calls.findMatches.mockImplementationOnce(answer).mockResolvedValueOnce([CSV]).mockImplementationOnce(answer);
    const showsNothing = () => {
      expect(matchesHeading()).not.toBeInTheDocument();
      expect(spinner()).not.toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    };
    await user.type(title(), "Export");
    await wait(SEARCH_DELAY_MS);
    showsNothing();
    await user.type(title(), " a");
    await wait(SEARCH_DELAY_MS);
    expect(matchesHeading()).toBeInTheDocument();
    await user.type(title(), "ll");
    await wait(SEARCH_DELAY_MS);
    showsNothing();
    expect(calls.findMatches).toHaveBeenCalledTimes(3);
  });

  test("WEB-03 after a failed search, switching to Bug and back searches the same title again", async () => {
    const { user, calls } = renderFeedback();
    calls.findMatches.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([CSV]);
    await user.type(title(), "Export");
    await wait(SEARCH_DELAY_MS);
    expect(matchesHeading()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bug" }));
    await user.click(screen.getByRole("button", { name: "Feature" }));
    await wait(SEARCH_DELAY_MS);
    expect(matchesHeading()).toBeInTheDocument();
    expect(calls.findMatches.mock.calls).toEqual([["Export"], ["Export"]]);
  });
});

describe("Votes and sending beside the matches", () => {
  test("WEB-03 at most three rows show under Someone asked this already", async () => {
    const { user, calls } = renderFeedback({ matches: () => [...SAMPLE_MATCHES, { id: "fourth", title: "A fourth", votes: 1 }] });
    await typeAndFind(user);
    expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual(
      SAMPLE_MATCHES.map((match) => `${match.title}Vote ${match.votes}`),
    );
    expect(calls.findMatches).toHaveBeenCalledWith(EXPORT_IDEA);
  });

  test("WEB-03 a Vote shows Voted 15, Send mine anyway and Done, and taking it back brings Cancel and Send back", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await typeAndFind(user);
    await user.click(csvButton());
    expect(csvButton()).toHaveTextContent("Voted 15");
    expect(csvButton()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Send mine anyway" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Done" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send" })).not.toBeInTheDocument();
    expect(calls.vote.mock.calls).toEqual([["export-csv"]]);

    await user.click(csvButton());
    expect(csvButton()).toHaveTextContent("Vote 14");
    expect(csvButton()).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(send()).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Done" })).not.toBeInTheDocument();
    expect(calls.removeVote.mock.calls).toEqual([["export-csv"]]);
  });

  test("WEB-03 after a Vote Done closes without posting", async () => {
    const { user, calls, onOpenChange } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await typeAndFind(user);
    await user.click(csvButton());
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(calls.post).not.toHaveBeenCalled();
  });

  test.each([
    ["Send", false],
    ["Send mine anyway", true],
  ])("WEB-03 with matches on screen %s posts at once", async (button, votes) => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await typeAndFind(user);
    if (votes) await user.click(csvButton());
    await user.type(details(), EXPORT_DETAILS);
    await user.click(screen.getByRole("button", { name: button }));
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", title: EXPORT_IDEA, details: EXPORT_DETAILS }]]);
  });

  test("WEB-03 switching to Bug and back keeps the title, details, image, matches and Vote", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await typeAndFind(user);
    await user.type(details(), EXPORT_DETAILS);
    await user.upload(screen.getByLabelText("Image"), png());
    await user.click(csvButton());

    await user.click(screen.getByRole("button", { name: "Bug" }));
    expect(matchesHeading()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(send()).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Feature" }));
    expect(title()).toHaveValue(EXPORT_IDEA);
    expect(details()).toHaveValue(EXPORT_DETAILS);
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    expect(csvButton()).toHaveTextContent("Voted 15");
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
    expect(calls.findMatches).toHaveBeenCalledTimes(1);
    expect(calls.vote).toHaveBeenCalledTimes(1);
  });

  test("WEB-03 a Vote stays when a later title finds the same item, and does not count for a title that finds another", async () => {
    const { user, calls } = renderFeedback({ matches: (typed) => (typed.includes("Excel") ? [SPREADSHEET] : [CSV]) });
    await typeAndFind(user);
    await user.click(csvButton());
    await user.clear(title());
    expect(matchesHeading()).not.toBeInTheDocument();
    await typeAndFind(user, "Open in Excel");
    expect(rowButton(SPREADSHEET.title)).toHaveTextContent("Vote 6");
    expect(send()).toBeInTheDocument();
    await user.clear(title());
    await typeAndFind(user);
    expect(csvButton()).toHaveTextContent("Voted 15");
    expect(calls.vote).toHaveBeenCalledTimes(1);
  });

  test("WEB-03 the count moves at once, then shows the server's number once the Vote is answered", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    const vote = pending<number>();
    calls.vote.mockReturnValueOnce(vote.promise);
    await typeAndFind(user);
    await user.click(csvButton());
    expect(csvButton()).toHaveTextContent("Voted 15");
    await settle(() => vote.answer(20));
    expect(csvButton()).toHaveTextContent("Voted 20");
    expect(calls.vote).toHaveBeenCalledExactlyOnceWith("export-csv");
  });

  test("WEB-03 after I reopen the dialog, a Vote on an item I had voted on counts once", async () => {
    const { user, calls, client, view } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    const dialog = (open: boolean) => (
      <FeedbackDialog open={open} onOpenChange={vi.fn()} client={client} appVersion="1.4.2" os="macOS 27.2" />
    );
    await typeAndFind(user);
    await user.click(csvButton());
    view.rerender(dialog(false));
    view.rerender(dialog(true));
    expect(title()).toHaveValue("");
    await typeAndFind(user);
    await user.click(csvButton());
    expect(csvButton()).toHaveTextContent("Voted 15");
    await user.click(csvButton());
    expect(csvButton()).toHaveTextContent("Vote 14");
    expect(calls.vote).toHaveBeenCalledTimes(2);
    expect(calls.removeVote).toHaveBeenCalledTimes(1);
  });

  test("WEB-03 a second press while a Vote is pending does nothing, Done waits, and a failed Vote is taken back with its line", async () => {
    const { user, calls, onOpenChange } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    const vote = pending<number>();
    calls.vote.mockReturnValueOnce(vote.promise);
    await typeAndFind(user);
    await user.click(csvButton());
    await user.click(csvButton());
    expect(calls.removeVote).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Done" })).toBeDisabled();

    await settle(() => vote.refuse(new Error("offline")));
    expect(csvButton()).toHaveTextContent("Vote 14");
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save your Vote. Try again.");
    expect(send()).toBeEnabled();

    await user.click(csvButton());
    expect(calls.vote).toHaveBeenCalledTimes(2);
    expect(csvButton()).toHaveTextContent("Voted 15");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test("WEB-06 a failed send of a feature request keeps the matches and my Vote", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES, nextAnswer: "failed" });
    await typeAndFind(user);
    await user.click(csvButton());
    await user.click(screen.getByRole("button", { name: "Send mine anyway" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send. Try again.");
    expect(title()).toHaveValue(EXPORT_IDEA);
    expect(csvButton()).toHaveTextContent("Voted 15");
    await user.click(csvButton());
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(calls.post).toHaveBeenCalledTimes(1);
  });

  test("WEB-03 while Send mine anyway is in flight a Vote press, Done and X do nothing", async () => {
    const { user, calls, onOpenChange } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    calls.post.mockReturnValueOnce(pending<PostAnswer>().promise);
    await typeAndFind(user);
    await user.click(csvButton());
    await user.click(screen.getByRole("button", { name: "Send mine anyway" }));
    await user.click(csvButton());
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(calls.removeVote).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(calls.post).toHaveBeenCalledTimes(1);
  });
});
