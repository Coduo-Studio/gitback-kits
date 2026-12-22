import { MAX_POST_LENGTH, MAX_QUERY_LENGTH } from "@gitback/core";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createFakeClient, SAMPLE_MATCHES, type NextAnswer } from "./fake-client";
import { FeedbackDialog } from "./feedback-dialog";
import { EMAIL_NOT_REMEMBERED_WARNING, REPLY_EMAIL_STORAGE_KEY } from "./storage";
import { SupportDialog } from "./support-dialog";
import type { KitMatch, PostAnswer } from "./client";

const EXPORT_IDEA = "Let me export a board to CSV so I can share it with people outside the team.";
const BUG_TEXT = "Dragging a card to another column puts it back after a second.";

function png(name = "shot.png", bytes = 10) {
  return new File([new Uint8Array(bytes)], name, { type: "image/png" });
}

function gif() {
  return new File([new Uint8Array(4)], "a.gif", { type: "image/gif" });
}

function renderFeedback({
  matches = () => [] as KitMatch[],
  nextAnswer = "sent" as NextAnswer,
  email,
}: { matches?: (text: string) => KitMatch[]; nextAnswer?: NextAnswer; email?: string } = {}) {
  const client = createFakeClient({ matches });
  client.nextAnswer = nextAnswer;
  const calls = {
    findMatches: vi.spyOn(client, "findMatches"),
    vote: vi.spyOn(client, "vote"),
    removeVote: vi.spyOn(client, "removeVote"),
    post: vi.spyOn(client, "post"),
  };
  const onOpenChange = vi.fn();
  const user = userEvent.setup({ applyAccept: false });
  const view = render(
    <FeedbackDialog open onOpenChange={onOpenChange} client={client} appVersion="1.4.2" os="macOS 27.2" email={email} />,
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

async function pasteFile(user: UserEvent, copied: File | File[], text = "") {
  await user.click(message());
  const types = text ? ["text/plain", "Files"] : ["Files"];
  await user.paste({ files: [copied].flat(), items: [], types, getData: () => text } as unknown as DataTransfer);
}

const fileDrag = (...files: File[]) => ({ dataTransfer: { types: ["Files"], files } });
const textDrag = { dataTransfer: { types: ["text/plain"], files: [] } };

function refuseLocalStorage() {
  const refusal = new DOMException("The operation is insecure.", "SecurityError");
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw refusal;
  });
  return refusal;
}

afterEach(() => vi.restoreAllMocks());

const email = () => screen.getByRole("textbox", { name: "Email for replies, optional" });
const message = () => screen.getByRole("textbox", { name: "Message" });
const send = () => screen.getByRole("button", { name: "Send" });

describe("Feedback & Bugs", () => {
  test("WEB-01 each tab changes the placeholder and keeps my text, and the post carries the chosen type", async () => {
    const { user, calls } = renderFeedback();
    expect(screen.getByRole("button", { name: "Feature", pressed: true })).toBeInTheDocument();
    expect(message()).toHaveAttribute("placeholder", "What would you like to do?");
    await user.type(message(), "Cards jump back");

    await user.click(screen.getByRole("button", { name: "Bug" }));
    expect(message()).toHaveAttribute("placeholder", "What went wrong?");
    await user.click(screen.getByRole("button", { name: "Feedback" }));
    expect(message()).toHaveAttribute("placeholder", "What is on your mind?");
    expect(message()).toHaveValue("Cards jump back");

    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feedback sent" })).toBeInTheDocument();
    expect(calls.post).toHaveBeenCalledWith({ type: "feedback", text: "Cards jump back" });
  });

  test.each([
    ["Feature", "feature", "Feature request sent"],
    ["Bug", "bug", "Bug report sent"],
    ["Feedback", "feedback", "Feedback sent"],
  ])("WEB-01 the %s tab sends its type and shows its sent title", async (tab, type, title) => {
    const { user, calls } = renderFeedback();
    await user.click(screen.getByRole("button", { name: tab }));
    await user.type(message(), "Something");
    await user.click(send());
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(calls.post).toHaveBeenCalledWith(expect.objectContaining({ type, text: "Something" }));
  });

  test("WEB-01 the app version and OS show and are sent only for Bug", async () => {
    const { user, calls } = renderFeedback();
    expect(screen.queryByText("v1.4.2 · macOS 27.2")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bug" }));
    expect(screen.getByText("v1.4.2 · macOS 27.2")).toBeInTheDocument();
    await user.type(message(), BUG_TEXT);
    await user.click(send());
    await screen.findByRole("heading", { name: "Bug report sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "bug", text: BUG_TEXT, appVersion: "1.4.2", os: "macOS 27.2" });
  });

  test("WEB-01 a feature request carries no app version or OS", async () => {
    const { user, calls } = renderFeedback();
    await user.type(message(), "Dark mode");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "Dark mode" });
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

    await user.type(message(), "See the picture");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "See the picture", image: second });
  });

  test("WEB-02 a pasted image shows as a thumbnail and is sent with a bug", async () => {
    const { user, calls } = renderFeedback();
    await user.click(screen.getByRole("button", { name: "Bug" }));
    const shot = png();
    await pasteFile(user, shot);
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    await user.type(message(), BUG_TEXT);
    await user.click(send());
    await screen.findByRole("heading", { name: "Bug report sent" });
    expect(calls.post).toHaveBeenCalledWith(expect.objectContaining({ type: "bug", image: shot }));
  });

  test("WEB-02 pasting text that comes with a picture of it keeps the text and attaches nothing", async () => {
    const { user, calls } = renderFeedback();
    await pasteFile(user, png(), "Q3 total 1200");
    expect.soft(message()).toHaveValue("Q3 total 1200");
    expect.soft(screen.queryByRole("img", { name: "Attached image" })).not.toBeInTheDocument();
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "Q3 total 1200" });
  });

  test.each([
    ["one file", ["screenshot.png"]],
    ["two files", ["screenshot.png", "second.png"]],
  ])("WEB-02 pasting %s copied in Finder, which come with their names as text, attaches the first and types nothing", async (_, names) => {
    const { user, calls } = renderFeedback();
    const files = names.map((name) => new File([new Uint8Array(4)], name, { type: "image/png" }));
    await pasteFile(user, files, names.join("\n"));
    expect.soft(message()).toHaveValue("");
    expect.soft(screen.queryByRole("img", { name: "Attached image" })).toBeInTheDocument();
    await user.type(message(), "See the picture");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "See the picture", image: files[0] });
  });

  test("WEB-02 dragged text is left to the browser and never shows Drop image", () => {
    const { calls } = renderFeedback();
    const dragOverWasLeftAlone = fireEvent.dragOver(message(), textDrag);
    expect.soft(screen.queryByText("Drop image")).not.toBeInTheDocument();
    const dropWasLeftAlone = fireEvent.drop(message(), textDrag);
    expect({ dragOverWasLeftAlone, dropWasLeftAlone }).toEqual({ dragOverWasLeftAlone: true, dropWasLeftAlone: true });
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-02 a dropped image shows as a thumbnail and is sent with feedback, and Drop image shows while dragging", async () => {
    const { user, calls } = renderFeedback();
    await user.click(screen.getByRole("button", { name: "Feedback" }));
    const shot = new File([new Uint8Array(4)], "photo.jpg", { type: "image/jpeg" });
    fireEvent.dragOver(message(), fileDrag());
    expect(screen.getByText("Drop image")).toBeInTheDocument();
    fireEvent.drop(message(), fileDrag(shot));
    expect(screen.queryByText("Drop image")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    await user.type(message(), "Nice photo view");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feedback sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feedback", text: "Nice photo view", image: shot });
  });

  test("WEB-02 a removed image is not sent", async () => {
    const { user, calls } = renderFeedback();
    await user.upload(screen.getByLabelText("Image"), png());
    await user.click(screen.getByRole("button", { name: "Remove image" }));
    expect(screen.queryByRole("img", { name: "Attached image" })).not.toBeInTheDocument();
    expect(screen.getByText("Add image")).toBeInTheDocument();
    await user.type(message(), "No picture");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "No picture" });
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
    await user.type(message(), "No picture");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "No picture" });
  });

  describe.each([
    ["a GIF", gif()],
    ["a PNG over 5 MB", png("big.png", 5 * 1024 * 1024 + 1)],
  ])("WEB-02 %s", (_, file) => {
    test.each([
      ["picked", (user: UserEvent) => user.upload(screen.getByLabelText("Image"), file)],
      ["pasted", (user: UserEvent) => pasteFile(user, file)],
      ["dropped", async () => fireEvent.drop(message(), fileDrag(file))],
    ])("%s shows one line and is not attached", async (_, give) => {
      const { user, calls } = renderFeedback();
      await give(user);
      expect(screen.getAllByRole("alert")).toHaveLength(1);
      expect(screen.getByRole("alert")).toHaveTextContent("Use a PNG or JPEG under 5 MB.");
      expect(screen.queryByRole("img", { name: "Attached image" })).not.toBeInTheDocument();
      await user.type(message(), "Text");
      await user.click(send());
      await screen.findByRole("heading", { name: "Feature request sent" });
      expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "Text" });
    });
  });

  test("WEB-03 Send shows the matches with their Vote counts, a Vote counts at once and a second press takes it back", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Someone asked this already" })).toBeInTheDocument();
    expect(calls.findMatches).toHaveBeenCalledWith(EXPORT_IDEA);
    expect(calls.post).not.toHaveBeenCalled();
    const csv = screen.getByRole("button", { name: "Vote on Export a board to CSV" });
    expect(csv).toHaveTextContent("14");
    expect(screen.getByRole("button", { name: "Vote on Download all items as a spreadsheet" })).toHaveTextContent("6");

    await user.click(csv);
    expect(csv).toHaveTextContent("15");
    expect(csv).toHaveAttribute("aria-pressed", "true");
    expect(calls.vote).toHaveBeenCalledWith("export-csv");

    await user.click(csv);
    expect(csv).toHaveTextContent("14");
    expect(csv).toHaveAttribute("aria-pressed", "false");
    expect(calls.removeVote).toHaveBeenCalledWith("export-csv");
    expect(screen.getByRole("button", { name: "Send mine anyway" })).toBeInTheDocument();
  });

  test.each([
    ["already includes my Vote", 1],
    ["does not include my Vote yet", 0],
  ])("WEB-03 a Vote lasts through Back and Send when the next answer %s", async (_, mineInAnswer) => {
    const { user, calls } = renderFeedback();
    const [csvMatch] = SAMPLE_MATCHES as [KitMatch];
    calls.findMatches
      .mockResolvedValueOnce([csvMatch])
      .mockResolvedValueOnce([{ ...csvMatch, votes: csvMatch.votes + mineInAnswer }]);
    calls.vote.mockResolvedValueOnce(15);
    calls.removeVote.mockResolvedValueOnce(14);
    const csv = () => screen.findByRole("button", { name: "Vote on Export a board to CSV" });
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    expect(await csv()).toHaveTextContent("14");
    await user.click(await csv());
    expect(await csv()).toHaveTextContent("15");

    await user.click(screen.getByRole("button", { name: "Back" }));
    await user.click(send());
    expect(await csv()).toHaveAttribute("aria-pressed", "true");
    expect(await csv()).toHaveTextContent("15");
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();

    await user.click(await csv());
    expect(await csv()).toHaveAttribute("aria-pressed", "false");
    expect(await csv()).toHaveTextContent("14");
    expect(calls.vote).toHaveBeenCalledTimes(1);
    expect(calls.removeVote).toHaveBeenCalledWith("export-csv");
  });

  test("WEB-03 the count moves at once, then shows the server's number once the Vote is answered", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    const vote = pending<number>();
    calls.vote.mockReturnValueOnce(vote.promise);
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    const csv = await screen.findByRole("button", { name: "Vote on Export a board to CSV" });
    await user.click(csv);
    expect(csv).toHaveTextContent("15");
    await settle(() => vote.answer(20));
    expect(csv).toHaveTextContent("20");
    expect(csv).toHaveAttribute("aria-pressed", "true");
    expect(calls.vote).toHaveBeenCalledExactlyOnceWith("export-csv");
  });

  test("WEB-03 after I reopen the dialog, a Vote on an item I had voted on counts once", async () => {
    const { user, calls, client, view } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    const voteOnCsv = async () => {
      await user.type(message(), EXPORT_IDEA);
      await user.click(send());
      const csv = await screen.findByRole("button", { name: "Vote on Export a board to CSV" });
      await user.click(csv);
      expect(csv).toHaveTextContent("15");
      return csv;
    };
    const dialog = (open: boolean) => (
      <FeedbackDialog open={open} onOpenChange={vi.fn()} client={client} appVersion="1.4.2" os="macOS 27.2" />
    );
    await voteOnCsv();
    view.rerender(dialog(false));
    view.rerender(dialog(true));
    const csv = await voteOnCsv();
    await user.click(csv);
    expect(csv).toHaveTextContent("14");
    expect(calls.vote).toHaveBeenCalledTimes(2);
    expect(calls.removeVote).toHaveBeenCalledTimes(1);
  });

  test("WEB-03 a Vote on one match does not stop me sending a new text that finds another", async () => {
    const [csvMatch, spreadsheetMatch] = SAMPLE_MATCHES as [KitMatch, KitMatch];
    const { user, calls } = renderFeedback({
      matches: (text) => [text === EXPORT_IDEA ? csvMatch : spreadsheetMatch],
    });
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    await user.click(await screen.findByRole("button", { name: "Vote on Export a board to CSV" }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    await user.clear(message());
    await user.type(message(), "Open in Excel");
    await user.click(send());
    await user.click(await screen.findByRole("button", { name: "Send mine anyway" }));
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "Open in Excel" });
  });

  test("WEB-03 typing stops at the longest message the API takes, and the matches query is cut to its own limit", async () => {
    const { user, calls } = renderFeedback();
    await user.click(message());
    await user.paste("a".repeat(MAX_POST_LENGTH - 1));
    await user.type(message(), "bc");
    const longest = `${"a".repeat(MAX_POST_LENGTH - 1)}b`;
    expect.soft(message()).toHaveValue(longest);
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect.soft(calls.findMatches).toHaveBeenCalledWith("a".repeat(MAX_QUERY_LENGTH));
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: longest });
  });

  test("WEB-03 Back returns to my typed text", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await user.click(screen.getByRole("button", { name: "Bug" }));
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    await user.click(await screen.findByRole("button", { name: "Back" }));
    expect(message()).toHaveValue(EXPORT_IDEA);
    expect(screen.getByRole("button", { name: "Bug", pressed: true })).toBeInTheDocument();
    expect(calls.findMatches.mock.calls).toEqual([[EXPORT_IDEA]]);
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-03 Send mine anyway posts my text", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    await user.click(await screen.findByRole("button", { name: "Send mine anyway" }));
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: EXPORT_IDEA });
  });

  test("WEB-03 after a Vote the button reads Done and closes without posting", async () => {
    const { user, calls, onOpenChange } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    await user.click(await screen.findByRole("button", { name: "Vote on Download all items as a spreadsheet" }));
    expect(screen.queryByRole("button", { name: "Send mine anyway" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(calls.post).not.toHaveBeenCalled();
  });

  test("WEB-03 with no matches the post goes straight out", async () => {
    const { user, calls } = renderFeedback();
    await user.type(message(), "Something new");
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(calls.findMatches).toHaveBeenCalledWith("Something new");
    expect(screen.queryByRole("heading", { name: "Someone asked this already" })).not.toBeInTheDocument();
    expect(calls.post).toHaveBeenCalledTimes(1);
  });

  test("WEB-04 email may stay empty, and the post then carries none", async () => {
    const { user, calls } = renderFeedback();
    expect(screen.getByRole("textbox", { name: "Email for replies, optional" })).toHaveValue("");
    await user.type(message(), "Hello");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "Hello" });
  });

  test("WEB-04 an email sent once fills either dialog the next time it opens", async () => {
    const { user, calls, view } = renderFeedback();
    await user.type(message(), "Hello");
    await user.type(screen.getByRole("textbox", { name: "Email for replies, optional" }), "maya@example.com");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "Hello", email: "maya@example.com" });
    view.unmount();

    const again = renderFeedback({ email: "prop@example.com" });
    expect(screen.getByRole("textbox", { name: "Email for replies, optional" })).toHaveValue("maya@example.com");
    again.view.unmount();

    render(<SupportDialog open onOpenChange={vi.fn()} client={createFakeClient()} />);
    expect(screen.getByRole("textbox", { name: "Your email" })).toHaveValue("maya@example.com");
  });

  test.each(["maya@work", "maya"])("WEB-04 an email the API refuses (%s) is not sent and says so, until I correct it", async (refused) => {
    const { user, calls } = renderFeedback();
    await user.type(message(), "Hello");
    await user.type(email(), refused);
    await user.click(send());
    expect(screen.getByRole("alert")).toHaveTextContent("Check your email address.");
    expect(calls.findMatches).not.toHaveBeenCalled();
    expect(calls.post).not.toHaveBeenCalled();

    await user.clear(email());
    await user.type(email(), "maya@example.com");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", text: "Hello", email: "maya@example.com" }]]);
  });

  test("WEB-04 a remembered email the API refuses is not sent, and Try again checks the email too", async () => {
    window.localStorage.setItem(REPLY_EMAIL_STORAGE_KEY, "maya@work");
    const { user, calls } = renderFeedback({ nextAnswer: "failed" });
    await user.type(message(), "Hello");
    await user.click(send());
    expect(screen.getByRole("alert")).toHaveTextContent("Check your email address.");
    expect(calls.post).not.toHaveBeenCalled();

    await user.clear(email());
    await user.click(send());
    expect(await screen.findByText("Couldn't send. Try again.")).toBeInTheDocument();
    await user.type(email(), "maya@work");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Check your email address.");
    expect(calls.post).toHaveBeenCalledTimes(1);
  });

  test("WEB-04 the email prop fills the field when nothing is stored", async () => {
    const { user, calls } = renderFeedback({ email: "prop@example.com" });
    expect(screen.getByRole("textbox", { name: "Email for replies, optional" })).toHaveValue("prop@example.com");
    await user.type(message(), "Hello");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "Hello", email: "prop@example.com" });
  });

  test("WEB-04 when the browser refuses localStorage the email prop fills the field and a sent post still shows as sent", async () => {
    const refusal = refuseLocalStorage();
    const warned = vi.spyOn(console, "warn").mockReturnValue(undefined);
    const { user, calls } = renderFeedback({ email: "prop@example.com" });
    expect(email()).toHaveValue("prop@example.com");
    await user.type(message(), "Hello");
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(calls.post).toHaveBeenCalledTimes(1);
    expect(warned).toHaveBeenCalledWith(EMAIL_NOT_REMEMBERED_WARNING, refusal);
  });

  test("WEB-04 a full localStorage does not hide a post that went through", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    vi.spyOn(console, "warn").mockReturnValue(undefined);
    const { user, calls } = renderFeedback({ email: "prop@example.com" });
    await user.type(message(), "Hello");
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(calls.post).toHaveBeenCalledTimes(1);
  });

  test("WEB-06 sent shows its screen with a link to the post, and Done closes", async () => {
    const { user, calls, onOpenChange } = renderFeedback();
    await user.type(message(), "Hello");
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View post" })).toHaveAttribute("href", "https://gitback.us");
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", text: "Hello" }]]);
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test("WEB-06 held shows its screen and no link", async () => {
    const { user, calls } = renderFeedback({ nextAnswer: "held" });
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(screen.getByText("It will be public once the team approves it.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View post" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", text: EXPORT_IDEA }]]);
  });

  test("WEB-06 a failed send keeps the type, text, email and image, and Try again sends them", async () => {
    const { user, calls, client } = renderFeedback({ nextAnswer: "failed" });
    const shot = png();
    await user.click(screen.getByRole("button", { name: "Bug" }));
    await user.type(message(), BUG_TEXT);
    await user.type(screen.getByRole("textbox", { name: "Email for replies, optional" }), "maya@example.com");
    await user.upload(screen.getByLabelText("Image"), shot);
    await user.click(send());

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send. Try again.");
    expect(screen.getByRole("button", { name: "Bug", pressed: true })).toBeInTheDocument();
    expect(message()).toHaveValue(BUG_TEXT);
    expect(screen.getByRole("textbox", { name: "Email for replies, optional" })).toHaveValue("maya@example.com");
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();

    client.nextAnswer = "sent";
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Bug report sent" })).toBeInTheDocument();
    const sent = { type: "bug", text: BUG_TEXT, email: "maya@example.com", image: shot, appVersion: "1.4.2", os: "macOS 27.2" };
    expect(calls.post).toHaveBeenNthCalledWith(1, sent);
    expect(calls.post).toHaveBeenNthCalledWith(2, sent);
  });

  test("WEB-06 a dropped post keeps everything and says to reword it", async () => {
    const { user, calls } = renderFeedback({ nextAnswer: "dropped" });
    const shot = png();
    await user.click(screen.getByRole("button", { name: "Feedback" }));
    await user.type(message(), "Rude words");
    await user.type(screen.getByRole("textbox", { name: "Email for replies, optional" }), "maya@example.com");
    await user.upload(screen.getByLabelText("Image"), shot);
    await user.click(send());

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send this. Try rewording it.");
    expect(screen.getByRole("button", { name: "Feedback", pressed: true })).toBeInTheDocument();
    expect(message()).toHaveValue("Rude words");
    expect(screen.getByRole("textbox", { name: "Email for replies, optional" })).toHaveValue("maya@example.com");
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Feedback sent" })).not.toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feedback", text: "Rude words", email: "maya@example.com", image: shot }]]);
  });

  describe.each([
    ["at once", ""],
    ["with an exit animation", "[data-state=open] { animation-name: enter } [data-state=closed] { animation-name: exit }"],
  ])("WEB-03 the dialog closes %s while matches load", (_, css) => {
    test.each([
      ["Cancel", (user: UserEvent) => user.click(screen.getByRole("button", { name: "Cancel" }))],
      ["X", (user: UserEvent) => user.click(screen.getByRole("button", { name: "Close" }))],
      ["Escape", (user: UserEvent) => user.keyboard("{Escape}")],
    ])("%s posts nothing", async (_, closeWith) => {
      const { user, calls, client, onOpenChange, view } = renderFeedback();
      const dialog = (open: boolean) => (
        <>
          <style>{css}</style>
          <FeedbackDialog open={open} onOpenChange={onOpenChange} client={client} appVersion="1.4.2" os="macOS 27.2" />
        </>
      );
      view.rerender(dialog(true));
      onOpenChange.mockImplementation((open: boolean) => view.rerender(dialog(open)));
      const matches = pending<KitMatch[]>();
      calls.findMatches.mockReturnValueOnce(matches.promise);
      await user.type(message(), "Hello");
      await user.click(send());
      await closeWith(user);
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(screen.queryAllByRole("dialog")).toHaveLength(css ? 1 : 0);
      await settle(() => matches.answer([]));
      expect(calls.post).not.toHaveBeenCalled();
    });
  });

  test("WEB-06 while a send is in flight the type, text, email and image stay as they were sent", async () => {
    const { user, calls } = renderFeedback();
    const shot = png();
    const answer = pending<PostAnswer>();
    calls.post.mockReturnValueOnce(answer.promise);
    await user.type(message(), "Hello");
    await user.type(email(), "maya@example.com");
    await user.upload(screen.getByLabelText("Image"), shot);
    await user.click(send());

    await user.click(screen.getByRole("button", { name: "Bug" }));
    await user.type(message(), " again");
    await user.type(email(), ".au");
    await user.click(screen.getByRole("button", { name: "Remove image" }));
    fireEvent.dragOver(message(), fileDrag());
    expect.soft(screen.queryByText("Drop image")).not.toBeInTheDocument();
    fireEvent.drop(message(), fileDrag(gif()));
    await pasteFile(user, gif());
    await user.upload(screen.getByLabelText("Image"), gif());

    expect.soft(screen.getByRole("button", { name: "Feature", pressed: true })).toBeInTheDocument();
    expect.soft(message()).toHaveValue("Hello");
    expect.soft(email()).toHaveValue("maya@example.com");
    expect.soft(screen.queryByRole("img", { name: "Attached image" })).toBeInTheDocument();
    expect.soft(screen.queryByRole("alert")).not.toBeInTheDocument();

    await settle(() => answer.answer({ kind: "held" }));
    expect(screen.getByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", text: "Hello", email: "maya@example.com", image: shot }]]);
  });

  test("WEB-06 after a failed send I can edit the draft again", async () => {
    const { user, calls, client } = renderFeedback({ nextAnswer: "failed" });
    await user.type(message(), "Hello");
    await user.click(send());
    await screen.findByRole("alert");
    await user.type(message(), " again");
    await user.click(screen.getByRole("button", { name: "Bug" }));
    expect(message()).toHaveValue("Hello again");
    expect(screen.getByRole("button", { name: "Bug", pressed: true })).toBeInTheDocument();
    client.nextAnswer = "sent";
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { name: "Bug report sent" });
    expect(calls.post).toHaveBeenLastCalledWith({ type: "bug", text: "Hello again", appVersion: "1.4.2", os: "macOS 27.2" });
  });

  test("WEB-03 Back does nothing while Send mine anyway is in flight, and X still closes", async () => {
    const { user, calls, onOpenChange } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    calls.post.mockReturnValueOnce(pending<PostAnswer>().promise);
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    await user.click(await screen.findByRole("button", { name: "Send mine anyway" }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Someone asked this already" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", text: EXPORT_IDEA }]]);
  });

  test("WEB-03 a second press while a Vote is pending does nothing, and a failed Vote is taken back", async () => {
    const { user, calls } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    const vote = pending<number>();
    calls.vote.mockReturnValueOnce(vote.promise);
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    const csv = await screen.findByRole("button", { name: "Vote on Export a board to CSV" });
    await user.click(csv);
    await user.click(csv);
    expect.soft(calls.removeVote).not.toHaveBeenCalled();
    expect.soft(csv).toBeDisabled();
    expect(screen.getByRole("button", { name: "Vote on Download all items as a spreadsheet" })).toBeEnabled();

    await settle(() => vote.refuse(new Error("offline")));
    expect(csv).toHaveAttribute("aria-pressed", "false");
    expect(csv).toHaveTextContent("14");
    expect(csv).toBeEnabled();
    expect(screen.getByRole("button", { name: "Send mine anyway" })).toBeInTheDocument();
  });

  test("WEB-03 a failed Vote says so until I press Vote again, and Done waits for the pending Vote", async () => {
    const { user, calls, onOpenChange } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    const vote = pending<number>();
    calls.vote.mockReturnValueOnce(vote.promise);
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    const csv = await screen.findByRole("button", { name: "Vote on Export a board to CSV" });
    await user.click(csv);
    expect.soft(screen.getByRole("button", { name: "Done" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect.soft(onOpenChange).not.toHaveBeenCalled();

    await settle(() => vote.refuse(new Error("offline")));
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save your Vote. Try again.");

    await user.click(csv);
    expect(calls.vote).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test("WEB-06 the line about a dropped post goes away when I send new text", async () => {
    const { user, calls } = renderFeedback({
      nextAnswer: "dropped",
      matches: (text) => (text === EXPORT_IDEA ? SAMPLE_MATCHES : []),
    });
    await user.type(message(), "Rude words");
    await user.click(send());
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send this. Try rewording it.");
    await user.clear(message());
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    await user.click(await screen.findByRole("button", { name: "Back" }));
    expect(message()).toHaveValue(EXPORT_IDEA);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(calls.findMatches).toHaveBeenLastCalledWith(EXPORT_IDEA);
    expect(calls.post.mock.calls).toEqual([[{ type: "feature", text: "Rude words" }]]);
  });
});
