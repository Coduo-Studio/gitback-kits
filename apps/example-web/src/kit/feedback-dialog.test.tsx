import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { createFakeClient, SAMPLE_MATCHES, type NextAnswer } from "./fake-client.ts";
import { FeedbackDialog } from "./feedback-dialog.tsx";
import { SupportDialog } from "./support-dialog.tsx";
import type { KitMatch } from "./client.ts";

const EXPORT_IDEA = "Let me export a board to CSV so I can share it with people outside the team.";
const BUG_TEXT = "Dragging a card to another column puts it back after a second.";

function png(name = "shot.png", bytes = 10) {
  return new File([new Uint8Array(bytes)], name, { type: "image/png" });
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
  const user = userEvent.setup();
  const view = render(
    <FeedbackDialog open onOpenChange={onOpenChange} client={client} appVersion="1.4.2" os="macOS 27.2" email={email} />,
  );
  return { client, calls, onOpenChange, user, view };
}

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
    await user.click(message());
    const shot = png();
    await user.paste({ files: [shot], items: [], types: ["Files"], getData: () => "" } as unknown as DataTransfer);
    expect(screen.getByRole("img", { name: "Attached image" })).toBeInTheDocument();
    await user.type(message(), BUG_TEXT);
    await user.click(send());
    await screen.findByRole("heading", { name: "Bug report sent" });
    expect(calls.post).toHaveBeenCalledWith(expect.objectContaining({ type: "bug", image: shot }));
  });

  test("WEB-02 a dropped image shows as a thumbnail and is sent with feedback, and Drop image shows while dragging", async () => {
    const { user, calls } = renderFeedback();
    await user.click(screen.getByRole("button", { name: "Feedback" }));
    const shot = new File([new Uint8Array(4)], "photo.jpg", { type: "image/jpeg" });
    fireEvent.dragOver(message(), { dataTransfer: { files: [] } });
    expect(screen.getByText("Drop image")).toBeInTheDocument();
    fireEvent.drop(message(), { dataTransfer: { files: [shot] } });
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

  test.each([
    ["a GIF", new File([new Uint8Array(4)], "a.gif", { type: "image/gif" })],
    ["a PNG over 5 MB", png("big.png", 5 * 1024 * 1024 + 1)],
  ])("WEB-02 %s shows one line and is not attached", async (_, file) => {
    const user = userEvent.setup({ applyAccept: false });
    const { calls } = renderFeedback();
    await user.upload(screen.getByLabelText("Image"), file);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent("Use a PNG or JPEG under 5 MB.");
    expect(screen.queryByRole("img", { name: "Attached image" })).not.toBeInTheDocument();
    await user.type(message(), "Text");
    await user.click(send());
    await screen.findByRole("heading", { name: "Feature request sent" });
    expect(calls.post).toHaveBeenCalledWith({ type: "feature", text: "Text" });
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

  test("WEB-03 Back returns to my typed text", async () => {
    const { user } = renderFeedback({ matches: () => SAMPLE_MATCHES });
    await user.click(screen.getByRole("button", { name: "Bug" }));
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    await user.click(await screen.findByRole("button", { name: "Back" }));
    expect(message()).toHaveValue(EXPORT_IDEA);
    expect(screen.getByRole("button", { name: "Bug", pressed: true })).toBeInTheDocument();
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

  test("WEB-04 the email prop fills the field when nothing is stored", async () => {
    renderFeedback({ email: "prop@example.com" });
    expect(screen.getByRole("textbox", { name: "Email for replies, optional" })).toHaveValue("prop@example.com");
  });

  test("WEB-06 sent shows its screen with a link to the post, and Done closes", async () => {
    const { user, onOpenChange } = renderFeedback();
    await user.type(message(), "Hello");
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View post" })).toHaveAttribute("href", "https://gitback.us");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test("WEB-06 held shows its screen and no link", async () => {
    const { user } = renderFeedback({ nextAnswer: "held" });
    await user.type(message(), EXPORT_IDEA);
    await user.click(send());
    expect(await screen.findByRole("heading", { name: "Feature request sent" })).toBeInTheDocument();
    expect(screen.getByText("It will be public once the team approves it.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View post" })).not.toBeInTheDocument();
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
    const { user } = renderFeedback({ nextAnswer: "dropped" });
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
  });
});
