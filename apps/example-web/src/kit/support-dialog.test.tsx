import { MAX_SUPPORT_MESSAGE_LENGTH } from "@gitback/core";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { SupportAnswer } from "./client";
import { createFakeClient, FAKE_BADGE_HREF, type NextAnswer } from "./fake-client";
import { FeedbackDialog } from "./feedback-dialog";
import { EMAIL_NOT_REMEMBERED_WARNING, REPLY_EMAIL_STORAGE_KEY } from "./storage";
import { SupportDialog } from "./support-dialog";

function renderSupport({ nextAnswer = "sent" as NextAnswer, email }: { nextAnswer?: NextAnswer; email?: string } = {}) {
  const client = createFakeClient();
  client.nextAnswer = nextAnswer;
  const sendToSupport = vi.spyOn(client, "sendToSupport");
  const onOpenChange = vi.fn();
  const user = userEvent.setup();
  const view = render(<SupportDialog open onOpenChange={onOpenChange} client={client} email={email} />);
  return { client, sendToSupport, onOpenChange, user, view };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const message = () => screen.getByRole("textbox", { name: "Message" });
const emailField = () => screen.getByRole("textbox", { name: "Your email" });

describe("Support", () => {
  test("WEB-05 Support cannot be sent without a message and an email", async () => {
    const { user, sendToSupport } = renderSupport();
    expect(message()).toHaveAttribute("placeholder", "How can we help?");
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await user.type(message(), "I was charged twice this month.");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await user.type(emailField(), "maya@example.com");
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    await user.clear(message());
    await user.type(emailField(), "{Enter}");
    expect(sendToSupport).not.toHaveBeenCalled();
  });

  test.each(["maya@work", "maya"])("WEB-05 a remembered email the API refuses (%s) is not sent and says so, until I correct it", async (refused) => {
    window.localStorage.setItem(REPLY_EMAIL_STORAGE_KEY, refused);
    const { user, sendToSupport } = renderSupport();
    await user.type(message(), "Help");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Check your email address.");
    expect(sendToSupport).not.toHaveBeenCalled();

    await user.clear(emailField());
    await user.type(emailField(), "maya@example.com");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByRole("heading", { name: "Message sent" });
    expect(sendToSupport).toHaveBeenCalledExactlyOnceWith({ message: "Help", email: "maya@example.com" });
  });

  test("WEB-05 after sending it names the address the reply goes to", async () => {
    const { user, sendToSupport, onOpenChange } = renderSupport({ email: "maya@example.com" });
    expect(emailField()).toHaveValue("maya@example.com");
    await user.type(message(), "I was charged twice this month.");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("heading", { name: "Message sent" })).toBeInTheDocument();
    expect(screen.getByText("We’ll reply to maya@example.com.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(sendToSupport).toHaveBeenCalledWith({ message: "I was charged twice this month.", email: "maya@example.com" });
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test("WEB-06 a failed Support send keeps the message and email, and Try again sends them", async () => {
    const { user, sendToSupport, client } = renderSupport({ nextAnswer: "failed" });
    await user.type(message(), "I was charged twice this month.");
    await user.type(emailField(), "maya@example.com");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send. Try again.");
    expect(message()).toHaveValue("I was charged twice this month.");
    expect(emailField()).toHaveValue("maya@example.com");

    client.nextAnswer = "sent";
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("We’ll reply to maya@example.com.")).toBeInTheDocument();
    expect(sendToSupport).toHaveBeenCalledTimes(2);
    expect(sendToSupport).toHaveBeenLastCalledWith({ message: "I was charged twice this month.", email: "maya@example.com" });
  });

  test("WEB-05 typing stops at the longest message", async () => {
    const { user, sendToSupport } = renderSupport({ email: "maya@example.com" });
    await user.click(message());
    await user.paste("a".repeat(MAX_SUPPORT_MESSAGE_LENGTH - 1));
    await user.type(message(), "bc");
    const longest = `${"a".repeat(MAX_SUPPORT_MESSAGE_LENGTH - 1)}b`;
    expect.soft(message()).toHaveValue(longest);
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByRole("heading", { name: "Message sent" });
    expect(sendToSupport).toHaveBeenCalledWith({ message: longest, email: "maya@example.com" });
  });

  test("WEB-06 while a Support send is in flight the message and email stay as they were sent", async () => {
    const { user, sendToSupport } = renderSupport({ email: "maya@example.com" });
    let answer!: (value: SupportAnswer) => void;
    sendToSupport.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await user.type(message(), "Help");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await user.type(message(), " again");
    await user.type(emailField(), ".au");
    expect.soft(message()).toHaveValue("Help");
    expect.soft(emailField()).toHaveValue("maya@example.com");

    expect(sendToSupport).toHaveBeenCalledExactlyOnceWith({ message: "Help", email: "maya@example.com" });

    await act(async () => answer({ kind: "failed" }));
    await user.type(message(), " again");
    expect(message()).toHaveValue("Help again");
  });

  test("WEB-04 an email sent to Support fills Support the next time it opens", async () => {
    const { user, view, sendToSupport } = renderSupport();
    await user.type(message(), "Help");
    await user.type(emailField(), "sam@example.com");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByRole("heading", { name: "Message sent" });
    expect(sendToSupport).toHaveBeenCalledWith({ message: "Help", email: "sam@example.com" });
    view.unmount();
    renderSupport({ email: "prop@example.com" });
    expect(emailField()).toHaveValue("sam@example.com");
  });

  test("WEB-05 when the browser refuses localStorage a sent message still shows as sent", async () => {
    const refusal = new DOMException("The operation is insecure.", "SecurityError");
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw refusal;
    });
    const warned = vi.spyOn(console, "warn").mockReturnValue(undefined);
    const { user, sendToSupport } = renderSupport({ email: "prop@example.com" });
    expect(emailField()).toHaveValue("prop@example.com");
    await user.type(message(), "Help");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("heading", { name: "Message sent" })).toBeInTheDocument();
    expect(sendToSupport).toHaveBeenCalledTimes(1);
    expect(warned).toHaveBeenCalledWith(EMAIL_NOT_REMEMBERED_WARNING, refusal);
  });

  test("WEB-05 an email that arrives after the dialog opens fills the field, until I edit it", async () => {
    const { user, view, client, onOpenChange, sendToSupport } = renderSupport();
    const rerender = (email: string) => view.rerender(<SupportDialog open onOpenChange={onOpenChange} client={client} email={email} />);
    expect(emailField()).toHaveValue("");
    rerender("maya@example.com");
    expect(emailField()).toHaveValue("maya@example.com");
    await user.clear(emailField());
    await user.type(emailField(), "sam@example.com");
    rerender("lee@example.com");
    expect(emailField()).toHaveValue("sam@example.com");
    expect(sendToSupport).not.toHaveBeenCalled();
  });

  test("WEB-05 the dialog follows the part of the page the keyboard leaves visible", () => {
    const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0, scale: 1 });
    vi.stubGlobal("visualViewport", viewport);
    const { sendToSupport } = renderSupport();
    const visible = () => ["--visible-height", "--visible-top"].map((name) => screen.getByRole("dialog").style.getPropertyValue(name));
    expect(visible()).toEqual(["800px", "0px"]);
    act(() => {
      Object.assign(viewport, { height: 410, offsetTop: 60 });
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(visible()).toEqual(["410px", "60px"]);
    expect(sendToSupport).not.toHaveBeenCalled();
  });

  test("WEB-05 when the confirmation mail did not go out, it still says Message sent and says so", async () => {
    const { user, sendToSupport } = renderSupport({ email: "maya@example.com" });
    sendToSupport.mockResolvedValueOnce({ kind: "sent", mailed: false });
    await user.type(message(), "Help");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("heading", { name: "Message sent" })).toBeInTheDocument();
    expect(screen.getByText("We’ll reply to maya@example.com. We couldn’t email you a confirmation.")).toBeInTheDocument();
    expect(sendToSupport).toHaveBeenCalledExactlyOnceWith({ message: "Help", email: "maya@example.com" });
  });

  test("WEB-05 while a message is sending, Escape and Close keep the dialog open, and it shows Message sent", async () => {
    const { user, sendToSupport, onOpenChange } = renderSupport({ email: "maya@example.com" });
    let answer!: (sent: SupportAnswer) => void;
    sendToSupport.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await user.type(message(), "Help");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).not.toHaveBeenCalled();
    await act(async () => answer({ kind: "sent", mailed: true }));
    expect(await screen.findByRole("heading", { name: "Message sent" })).toBeInTheDocument();
    expect(sendToSupport).toHaveBeenCalledExactlyOnceWith({ message: "Help", email: "maya@example.com" });
  });
});

describe("Powered by Gitback.us", () => {
  test("BADGE-01 on web both dialogs show Powered by Gitback.us linking to the Board's link, and none when its Plan drops it", async () => {
    const client = createFakeClient();
    const { unmount } = render(<SupportDialog open onOpenChange={vi.fn()} client={client} />);
    expect(await screen.findByRole("link", { name: "Powered by Gitback.us" })).toHaveAttribute("href", FAKE_BADGE_HREF);
    unmount();
    render(<FeedbackDialog open onOpenChange={vi.fn()} client={client} appVersion="1.0" os="macOS" />);
    expect(await screen.findByRole("link", { name: "Powered by Gitback.us" })).toHaveAttribute("target", "_blank");
  });

  test("BADGE-01 on web a Board whose Plan drops the badge, or a failed read, shows none", async () => {
    for (const answer of [async () => null, async () => Promise.reject(new Error("offline"))]) {
      const client = createFakeClient();
      const read = vi.spyOn(client, "badgeHref").mockImplementation(answer);
      const { unmount } = render(<SupportDialog open onOpenChange={vi.fn()} client={client} />);
      await act(async () => {
        await read.mock.results[0]?.value.catch(() => null);
      });
      expect(read).toHaveBeenCalledOnce();
      expect(screen.queryByRole("link", { name: "Powered by Gitback.us" })).toBeNull();
      unmount();
    }
  });
});
