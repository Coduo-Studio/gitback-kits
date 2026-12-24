import { act, render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { SaveEmailAnswer } from "./client";
import { createFakeClient, type NextAnswer } from "./fake-client";
import { FeedbackDialog } from "./feedback-dialog";
import { EMAIL_NOT_REMEMBERED_WARNING, REPLY_EMAIL_STORAGE_KEY } from "./storage";
import { SupportDialog } from "./support-dialog";

const POST_TITLE = "Export a board to CSV file";
const FIRST_POST_ID = "post-1";
const MAYA = "maya@example.com";
const SAM = "sam@example.com";
const FAILED_LINE = "Couldn't send. Try again.";
const CHECK_LINE = "Check your email address.";

function openFeedback({ client = createFakeClient(), email }: { client?: ReturnType<typeof createFakeClient>; email?: string } = {}) {
  const saveEmail = vi.spyOn(client, "saveEmail");
  const stopEmails = vi.spyOn(client, "stopEmails");
  const onOpenChange = vi.fn();
  const dialog = (open: boolean) => (
    <FeedbackDialog open={open} onOpenChange={onOpenChange} client={client} email={email} appVersion="1.4.2" os="macOS 27.2" />
  );
  const view = render(dialog(true));
  const setOpen = (open: boolean) => view.rerender(dialog(open));
  return { client, saveEmail, stopEmails, onOpenChange, setOpen, view, user: userEvent.setup() };
}

async function sendPost(user: UserEvent) {
  await user.type(screen.getByRole("textbox", { name: "Title" }), POST_TITLE);
  await user.click(button("Send"));
  await screen.findByRole("heading", { name: "Feature request sent" });
}

async function openSentPost({ nextAnswer = "sent", email }: { nextAnswer?: NextAnswer; email?: string } = {}) {
  const opened = openFeedback({ email });
  opened.client.nextAnswer = nextAnswer;
  await sendPost(opened.user);
  return opened;
}

const button = (name: string) => screen.getByRole("button", { name });
const emailField = () => screen.getByRole("textbox", { name: "Email for replies" });
const remembered = () => window.localStorage.getItem(REPLY_EMAIL_STORAGE_KEY);

afterEach(() => vi.restoreAllMocks());

describe("the reply email of a post", () => {
  test.each(["sent", "held"] as const)("WEB-06 on the %s screen I save an email, see where replies go, and stop them", async (nextAnswer) => {
    const { user, client, saveEmail, stopEmails, onOpenChange } = await openSentPost({ nextAnswer });
    expect(emailField()).toHaveValue("");
    expect(button("Save")).toBeDisabled();
    await user.type(emailField(), ` ${MAYA} `);
    await user.click(button("Save"));

    expect(await screen.findByText("Replies go to")).toBeInTheDocument();
    expect(screen.getByText(MAYA)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(saveEmail.mock.calls).toEqual([[{ postId: FIRST_POST_ID, email: MAYA }]]);
    expect([...client.replyEmails]).toEqual([[FIRST_POST_ID, MAYA]]);
    expect(remembered()).toBe(MAYA);

    await user.click(button("Stop emails"));
    expect(await screen.findByRole("textbox", { name: "Email for replies" })).toHaveValue("");
    expect(screen.queryByText("Replies go to")).not.toBeInTheDocument();
    expect(stopEmails.mock.calls).toEqual([[FIRST_POST_ID]]);
    expect([...client.replyEmails]).toEqual([]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test("WEB-06 Done saves an address I edited, then closes", async () => {
    const { user, client, saveEmail, onOpenChange } = await openSentPost({ email: MAYA });
    await user.clear(emailField());
    await user.type(emailField(), SAM);
    await user.click(button("Done"));
    await vi.waitFor(() => expect(onOpenChange.mock.calls).toEqual([[false]]));
    expect(saveEmail.mock.calls).toEqual([[{ postId: FIRST_POST_ID, email: SAM }]]);
    expect([...client.replyEmails]).toEqual([[FIRST_POST_ID, SAM]]);
    expect(remembered()).toBe(SAM);
  });

  test.each([MAYA, "maya@work"])("WEB-06 Done closes without saving an address that was only filled in (%s)", async (email) => {
    const { user, saveEmail, onOpenChange } = await openSentPost({ email });
    expect(emailField()).toHaveValue(email);
    await user.click(button("Done"));
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(saveEmail).not.toHaveBeenCalled();
    expect(remembered()).toBeNull();
  });

  test("WEB-06 Done closes when the field is empty, also when I emptied it", async () => {
    const { user, saveEmail, onOpenChange } = await openSentPost({ email: MAYA });
    await user.clear(emailField());
    await user.click(button("Done"));
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(saveEmail).not.toHaveBeenCalled();
  });

  test.each(["Done", "Save"])("WEB-06 %s with an invalid address says to check it and stays open, until I correct it", async (press) => {
    const { user, saveEmail, onOpenChange } = await openSentPost();
    await user.type(emailField(), "maya@work");
    await user.click(button(press));
    expect(screen.getByRole("alert")).toHaveTextContent(CHECK_LINE);
    expect(emailField()).toHaveValue("maya@work");
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(saveEmail).not.toHaveBeenCalled();

    await user.type(emailField(), ".com");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(button(press));
    await vi.waitFor(() => expect(saveEmail.mock.calls).toEqual([[{ postId: FIRST_POST_ID, email: "maya@work.com" }]]));
  });

  test("WEB-06 after Stop emails, Done saves the same address when I type it again", async () => {
    const { user, saveEmail, onOpenChange } = await openSentPost({ email: MAYA });
    await user.click(button("Save"));
    await user.click(await screen.findByRole("button", { name: "Stop emails" }));
    await user.type(await screen.findByRole("textbox", { name: "Email for replies" }), MAYA);
    await user.click(button("Done"));
    await vi.waitFor(() => expect(onOpenChange.mock.calls).toEqual([[false]]));
    expect(saveEmail).toHaveBeenCalledTimes(2);
  });

  test("WEB-06 Done closes from the saved screen without saving again", async () => {
    const { user, saveEmail, onOpenChange } = await openSentPost({ email: MAYA });
    await user.click(button("Save"));
    await screen.findByText("Replies go to");
    await user.click(button("Done"));
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(saveEmail).toHaveBeenCalledTimes(1);
  });

  test("WEB-06 Escape closes without saving what I typed", async () => {
    const { user, saveEmail, onOpenChange } = await openSentPost();
    await user.type(emailField(), `${MAYA}{Escape}`);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(saveEmail).not.toHaveBeenCalled();
  });

  test.each(["Save", "Done"])("WEB-06 a failed %s keeps the address, says so and remembers nothing", async (press) => {
    const { user, client, onOpenChange } = await openSentPost();
    client.nextAnswer = "failed";
    await user.type(emailField(), MAYA);
    await user.click(button(press));
    expect(await screen.findByRole("alert")).toHaveTextContent(FAILED_LINE);
    expect(emailField()).toHaveValue(MAYA);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(remembered()).toBeNull();

    client.nextAnswer = "sent";
    await user.click(button("Save"));
    expect(await screen.findByText("Replies go to")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("WEB-06 after a failed Save of a filled-in address, Done saves it again and closes only when that works", async () => {
    const { user, client, saveEmail, onOpenChange } = await openSentPost({ email: MAYA });
    client.nextAnswer = "failed";
    await user.click(button("Save"));
    expect(await screen.findByRole("alert")).toHaveTextContent(FAILED_LINE);
    await user.click(button("Done"));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(saveEmail).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole("alert")).toHaveTextContent(FAILED_LINE);

    client.nextAnswer = "sent";
    await user.click(button("Done"));
    await vi.waitFor(() => expect(onOpenChange.mock.calls).toEqual([[false]]));
    expect([...client.replyEmails]).toEqual([[FIRST_POST_ID, MAYA]]);
  });

  test("WEB-06 a failed Stop emails keeps the address and says so", async () => {
    const { user, client, stopEmails } = await openSentPost({ email: MAYA });
    await user.click(button("Save"));
    await screen.findByText("Replies go to");
    stopEmails.mockRejectedValueOnce(new Error("offline"));
    await user.click(button("Stop emails"));
    expect(await screen.findByRole("alert")).toHaveTextContent(FAILED_LINE);
    expect(screen.getByText(MAYA)).toBeInTheDocument();
    expect([...client.replyEmails]).toEqual([[FIRST_POST_ID, MAYA]]);

    await user.click(button("Stop emails"));
    expect(await screen.findByRole("textbox", { name: "Email for replies" })).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("WEB-06 while a save runs the address stays as it was sent, and its answer never closes a dialog I opened since", async () => {
    const { user, saveEmail, onOpenChange, setOpen } = await openSentPost();
    let answer!: (value: SaveEmailAnswer) => void;
    saveEmail.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await user.type(emailField(), MAYA);
    await user.click(button("Done"));
    await user.type(emailField(), ".au{Enter}");
    expect(emailField()).toHaveValue(MAYA);
    expect(button("Save")).toBeDisabled();
    expect(button("Done")).toBeDisabled();
    expect(saveEmail).toHaveBeenCalledTimes(1);

    setOpen(false);
    setOpen(true);
    await act(async () => answer({ kind: "saved" }));
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("");
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(remembered()).toBe(MAYA);
  });
});

describe("the remembered address", () => {
  test("WEB-04 an email saved for a post fills the field after the next post, and Support", async () => {
    const { user, client, setOpen, saveEmail, view } = await openSentPost();
    await user.type(emailField(), `${SAM}{Enter}`);
    await screen.findByText("Replies go to");
    setOpen(false);
    setOpen(true);
    await sendPost(user);
    expect(emailField()).toHaveValue(SAM);
    await user.click(button("Save"));
    await screen.findByText("Replies go to");
    expect(saveEmail).toHaveBeenLastCalledWith({ postId: "post-2", email: SAM });
    view.unmount();

    render(<SupportDialog open onOpenChange={vi.fn()} client={client} email={MAYA} />);
    expect(screen.getByRole("textbox", { name: "Your email" })).toHaveValue(SAM);
  });

  test("WEB-04 an email sent to Support fills the field after a post", async () => {
    const user = userEvent.setup();
    const support = render(<SupportDialog open onOpenChange={vi.fn()} client={createFakeClient()} />);
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Help");
    await user.type(screen.getByRole("textbox", { name: "Your email" }), SAM);
    await user.click(button("Send"));
    await screen.findByRole("heading", { name: "Message sent" });
    support.unmount();

    await openSentPost({ email: MAYA });
    expect(emailField()).toHaveValue(SAM);
  });

  test("WEB-04 the email prop fills the field after a post when nothing is remembered", async () => {
    await openSentPost({ email: MAYA });
    expect(emailField()).toHaveValue(MAYA);
  });

  test("WEB-06 when the browser refuses localStorage a post still shows as sent, and its email is saved", async () => {
    const refusal = new DOMException("The operation is insecure.", "SecurityError");
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw refusal;
    });
    const warned = vi.spyOn(console, "warn").mockReturnValue(undefined);
    const { user, client } = await openSentPost({ email: MAYA });
    expect(screen.getByText(POST_TITLE)).toBeInTheDocument();
    expect(emailField()).toHaveValue(MAYA);
    await user.click(button("Save"));
    expect(await screen.findByText("Replies go to")).toBeInTheDocument();
    expect([...client.replyEmails]).toEqual([[FIRST_POST_ID, MAYA]]);
    expect(warned).toHaveBeenCalledWith(EMAIL_NOT_REMEMBERED_WARNING, refusal);
  });

  test("WEB-06 an email that arrives after the post is sent fills the field, and Done does not save it", async () => {
    const client = createFakeClient();
    const saveEmail = vi.spyOn(client, "saveEmail");
    const onOpenChange = vi.fn();
    const dialog = (email?: string) => (
      <FeedbackDialog open onOpenChange={onOpenChange} client={client} email={email} appVersion="1.4.2" os="macOS 27.2" />
    );
    const view = render(dialog());
    const user = userEvent.setup();
    await sendPost(user);
    expect(emailField()).toHaveValue("");
    view.rerender(dialog(MAYA));
    expect(emailField()).toHaveValue(MAYA);
    await user.click(button("Done"));
    expect(saveEmail).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
