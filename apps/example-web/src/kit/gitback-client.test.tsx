import { createGitbackClient, INSTALL_ID_STORAGE_KEY, SEND_TIMEOUT_MS, MAX_APP_VERSION_LENGTH, MAX_OS_LENGTH, MAX_POST_LENGTH, MAX_QUERY_LENGTH, MAX_TITLE_LENGTH } from "@gitback/core";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { App } from "../App";
import { MAX_DETAILS_LENGTH } from "./feedback-dialog";
import { createGitbackKitClient, signOutOfGitback } from "./gitback-client";
import { JsdomFormRequest } from "./jsdom-form-request";
import { localStorageGitbackStorage, REPLY_EMAIL_STORAGE_KEY } from "./storage";

const KEY = "pk_test_board";
const INSTALL_ID = "install-1";
const API = "https://gitback.us/api/v1";
const POST_URL = "https://gitback.us/b/acme/app/feedback/1";
const WRITTEN = { status: 201, body: { id: "D_1", status: "written", link: POST_URL } };
const NO_MATCHES = { status: 200, body: { matches: [] } };

type Answer = { status: number; body: unknown };
type Answers = Record<string, Answer>;

function sentBody(body: unknown): unknown {
  if (body instanceof FormData) return Object.fromEntries(body);
  return typeof body === "string" ? JSON.parse(body) : undefined;
}

function stubbedFetch(answers: Answers, api = API) {
  window.localStorage.setItem(INSTALL_ID_STORAGE_KEY, INSTALL_ID);
  vi.stubGlobal("Request", JsdomFormRequest);
  const sent: { call: string; authorization: string | null; isForm: boolean; body: unknown }[] = [];
  const fetch = async ({ method, url: href, headers, body }: Request) => {
    const url = new URL(href);
    const call = `${method} ${url.origin}${url.pathname}`.replace(api, "");
    if (call === "GET /badge") return Response.json({ href: null });
    sent.push({ call, authorization: headers.get("authorization"), isForm: body instanceof FormData, body: sentBody(body) });
    const answer = { "GET /feedback/matches": NO_MATCHES, ...answers }[call];
    if (!answer) throw new Error(`No stubbed answer for ${call}`);
    return Response.json(answer.body, { status: answer.status });
  };
  return { sent, fetch };
}

afterEach(() => vi.unstubAllGlobals());

function kitClient(answers: Answers) {
  const { sent, fetch } = stubbedFetch(answers);
  return { sent, client: createGitbackKitClient(createGitbackClient({ key: KEY, storage: localStorageGitbackStorage, fetch })) };
}

const refused = (status: number): Answer => ({ status, body: { error: "Refused" } });

describe("the real client", () => {
  test("WEB-08 a match's Votes are its web and app Votes together", async () => {
    const match = { id: "D_9", number: 9, title: "Dark mode", kind: "feature", votes: { web: 3, app: 2 } };
    const { client } = kitClient({ "GET /feedback/matches": { status: 200, body: { matches: [match] } } });
    expect(await client.findMatches("dark")).toEqual([{ id: "D_9", title: "Dark mode", votes: 5 }]);
  });

  test("WEB-08 a long text whose limit falls inside an emoji is still searched for matches", async () => {
    const { client, sent } = kitClient({});
    expect(await client.findMatches(`${"a".repeat(MAX_QUERY_LENGTH - 1)}😀 more`)).toEqual([]);
    expect(sent.map(({ call }) => call)).toEqual(["GET /feedback/matches"]);
  });

  test("WEB-08 a refused match search or Vote rejects, so the dialog takes the Vote back", async () => {
    const { client } = kitClient({
      "GET /feedback/matches": refused(403),
      "POST /votes": refused(429),
      "DELETE /votes": refused(404),
    });
    await expect(client.findMatches("dark")).rejects.toThrow("Refused");
    await expect(client.vote("D_9")).rejects.toThrow("Refused");
    await expect(client.removeVote("D_9")).rejects.toThrow("Refused");
  });

  test("WEB-08 a refused match search or Vote keeps its reason for the app's own code", async () => {
    const { client } = kitClient({
      "GET /feedback/matches": refused(403),
      "POST /votes": refused(429),
      "DELETE /votes": refused(404),
    });
    await expect(client.findMatches("dark")).rejects.toMatchObject({ reason: "unpublished" });
    await expect(client.vote("D_9")).rejects.toMatchObject({ reason: "capped" });
    await expect(client.removeVote("D_9")).rejects.toMatchObject({ reason: "no-item" });
  });

  test.each([true, false])("WEB-08 a sent Support message says whether its mail went out (mailed: %s)", async (mailed) => {
    const { client } = kitClient({ "POST /support": { status: 201, body: { status: "sent", mailed } } });
    expect(await client.sendToSupport({ message: "Help", email: "maya@example.com" })).toEqual({ kind: "sent", mailed });
  });

  test("KIT-01 after signing out, the next post has no user id and the last reply email is forgotten", async () => {
    const { sent, fetch } = stubbedFetch({ "POST /feedback": WRITTEN });
    const gitback = createGitbackClient({ key: KEY, storage: localStorageGitbackStorage, fetch });
    await gitback.identify("user-7");
    window.localStorage.setItem(REPLY_EMAIL_STORAGE_KEY, "maya@example.com");

    await signOutOfGitback(gitback);
    await createGitbackKitClient(gitback).post({ type: "feature", title: "Hi" });

    expect(sent.map(({ body }) => body)).toEqual([{ kind: "feature", title: "Hi", installId: INSTALL_ID }]);
    expect(window.localStorage.getItem(REPLY_EMAIL_STORAGE_KEY)).toBeNull();
  });

  test("WEB-08 Vote and taking it back answer the server's own count, web and app Votes together", async () => {
    const answer = (voted: boolean, app: number) => ({ status: 200, body: { subjectId: "D_9", voted, votes: { web: 3, app } } });
    const { client } = kitClient({ "POST /votes": answer(true, 3), "DELETE /votes": answer(false, 2) });
    expect(await client.vote("D_9")).toBe(6);
    expect(await client.removeVote("D_9")).toBe(5);
  });

  test("WEB-08 a bug's long OS and app version are cut to what the API takes, without splitting an emoji", async () => {
    const { client, sent } = kitClient({ "POST /bugs": WRITTEN });
    const os = "o".repeat(MAX_OS_LENGTH - 1);
    const appVersion = "1".repeat(MAX_APP_VERSION_LENGTH - 1);
    await client.post({ type: "bug", title: "Hi", os: `${os}😀 more`, appVersion: `${appVersion}😀 more` });
    expect(sent.map(({ body }) => body)).toEqual([{ text: "Hi", os, appVersion, installId: INSTALL_ID }]);
  });

  test("WEB-08 a bug is sent as one text with a blank line between, and a feature request as title and body", async () => {
    const { client, sent } = kitClient({ "POST /bugs": WRITTEN, "POST /feedback": WRITTEN });
    await client.post({ type: "bug", title: "Card jumps back", details: "After a second.", appVersion: "1", os: "x" });
    await client.post({ type: "feature", title: "Export", details: "To CSV." });
    expect(sent.map(({ call, body }) => [call, body])).toEqual([
      ["POST /bugs", { text: "Card jumps back\n\nAfter a second.", appVersion: "1", os: "x", installId: INSTALL_ID }],
      ["POST /feedback", { kind: "feature", title: "Export", body: "To CSV.", installId: INSTALL_ID }],
    ]);
  });

  test.each([
    ["held", { kind: "held", id: "D_1" }],
    ["dropped", { kind: "dropped" }],
    ["written", { kind: "written", id: "D_1", url: undefined }],
  ])("WEB-08 a post saved as %s without a link is never answered as failed", async (status, answer) => {
    const { client } = kitClient({ "POST /feedback": { status: 201, body: { id: "D_1", status } } });
    expect(await client.post({ type: "feature", title: "Export" })).toEqual(answer);
  });

  test.each([
    [404, "support-off"],
    [401, "unauthorized"],
    [429, "capped"],
  ])("WEB-08 Support refused with %i answers failed with the reason %s", async (status, reason) => {
    const { client } = kitClient({ "POST /support": refused(status) });
    expect(await client.sendToSupport({ message: "Help", email: "maya@example.com" })).toEqual({ kind: "failed", reason });
  });

  test("WEB-08 saving a post's email and stopping its emails send the post's id", async () => {
    const answer = (email: boolean) => ({ status: 200, body: { id: "D_1", email } });
    const { client, sent } = kitClient({ "POST /feedback/email": answer(true), "DELETE /feedback/email": answer(false) });
    expect(await client.saveEmail({ postId: "D_1", email: "maya@example.com" })).toEqual({ kind: "saved" });
    expect(await client.stopEmails("D_1")).toEqual({ kind: "stopped" });
    const authorization = `Bearer ${KEY}`;
    expect(sent).toEqual([
      { call: "POST /feedback/email", authorization, isForm: false, body: { postId: "D_1", email: "maya@example.com", installId: INSTALL_ID } },
      { call: "DELETE /feedback/email", authorization, isForm: false, body: { postId: "D_1", installId: INSTALL_ID } },
    ]);
  });

  test("WEB-08 a refused save or stop of a post's emails answers failed with its own reason", async () => {
    const { client } = kitClient({ "POST /feedback/email": refused(404), "DELETE /feedback/email": refused(503) });
    expect(await client.saveEmail({ postId: "D_1", email: "maya@example.com" })).toEqual({ kind: "failed", reason: "no-item" });
    expect(await client.stopEmails("D_1")).toEqual({ kind: "failed", reason: "server" });
  });

  test("WEB-08 a post refused for its key or the limit answers failed with its own reason", async () => {
    const wrongKey = kitClient({ "POST /feedback": refused(401) });
    const spent = kitClient({ "POST /bugs": refused(429) });
    expect(await wrongKey.client.post({ type: "feedback", title: "Hi" })).toEqual({ kind: "failed", reason: "unauthorized" });
    expect(await spent.client.post({ type: "bug", title: "Hi" })).toEqual({ kind: "failed", reason: "capped" });
  });
});

describe("a send with no answer", () => {
  afterEach(() => vi.useRealTimers());

  test.each([
    ["Feedback & Bugs", "Title", "Cards jump back"],
    ["Support", "Message", "Help"],
  ])("WEB-06 in %s, after SEND_TIMEOUT_MS it says it couldn't send, keeps the draft and closes again", async (opener, field, draft) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    window.localStorage.setItem(INSTALL_ID_STORAGE_KEY, INSTALL_ID);
    vi.stubGlobal("Request", JsdomFormRequest);
    vi.stubGlobal("fetch", (request: Request) =>
      request.method === "GET" ? Promise.resolve(Response.json(NO_MATCHES.body)) : new Promise<Response>(() => {}),
    );
    render(<App gitbackKey={KEY} />);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole("button", { name: opener }));
    await user.type(screen.getByRole("textbox", { name: field }), draft);
    if (opener === "Support") await user.type(screen.getByRole("textbox", { name: "Your email" }), "maya@example.com");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(SEND_TIMEOUT_MS));
    expect(await screen.findByText("Couldn't send. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: field })).toHaveValue(draft);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe.each(["fake", "real"] as const)("the example's dialogs with the %s client", (which) => {
  function openExample(answers: Answers = {}) {
    const { sent, fetch } = stubbedFetch(answers);
    vi.stubGlobal("fetch", fetch);
    render(<App gitbackKey={which === "real" ? KEY : undefined} />);
    return { sent, user: userEvent.setup() };
  }

  test.each([
    ["Feature", "Feature request sent", "POST /feedback", { kind: "feature", title: "Cards jump back", body: "After a second." }],
    ["Bug", "Bug report sent", "POST /bugs", { text: "Cards jump back\n\nAfter a second.", appVersion: "1.4.2", os: "macOS 27.2" }],
    ["Feedback", "Feedback sent", "POST /feedback", { kind: "feedback", title: "Cards jump back", body: "After a second." }],
  ])("WEB-08 a %s with details and an image is sent and shows its screen", async (tab, title, call, fields) => {
    const { sent, user } = openExample({ [call]: WRITTEN });
    await user.click(screen.getByRole("button", { name: "Feedback & Bugs" }));
    await user.click(screen.getByRole("button", { name: tab }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Cards jump back");
    await user.type(screen.getByRole("textbox", { name: "Details, optional" }), "After a second.");
    await user.upload(screen.getByLabelText("Image"), new File([new Uint8Array(3)], "shot.png", { type: "image/png" }));
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    if (which === "fake") return expect(sent).toEqual([]);
    expect(screen.getByRole("link", { name: "View post" })).toHaveAttribute("href", POST_URL);
    const post = sent.find((request) => request.call === call);
    const image = expect.objectContaining({ name: "shot.png", type: "image/png" });
    expect(post).toEqual({
      call,
      authorization: `Bearer ${KEY}`,
      isForm: true,
      body: { ...fields, installId: INSTALL_ID, screenshot: image },
    });
  });

  test("WEB-08 I save an email for the post I sent, then stop its emails", async () => {
    const { sent, user } = openExample({
      "POST /feedback": WRITTEN,
      "POST /feedback/email": { status: 200, body: { id: "D_1", email: true } },
      "DELETE /feedback/email": { status: 200, body: { id: "D_1", email: false } },
    });
    await user.click(screen.getByRole("button", { name: "Feedback & Bugs" }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Hi");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await user.type(await screen.findByRole("textbox", { name: "Email for replies" }), "maya@example.com");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.click(await screen.findByRole("button", { name: "Stop emails" }));
    expect(await screen.findByRole("textbox", { name: "Email for replies" })).toHaveValue("");
    if (which === "fake") return expect(sent).toEqual([]);
    expect(sent.slice(1).map(({ call, body }) => [call, body])).toEqual([
      ["POST /feedback/email", { postId: "D_1", email: "maya@example.com", installId: INSTALL_ID }],
      ["DELETE /feedback/email", { postId: "D_1", installId: INSTALL_ID }],
    ]);
  });

  test("WEB-08 the longest title and details fit a bug's text exactly", async () => {
    const { sent, user } = openExample({ "POST /bugs": WRITTEN });
    await user.click(screen.getByRole("button", { name: "Feedback & Bugs" }));
    await user.click(screen.getByRole("button", { name: "Bug" }));
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    await user.paste("t".repeat(MAX_TITLE_LENGTH));
    await user.click(screen.getByRole("textbox", { name: "Details, optional" }));
    await user.paste("d".repeat(MAX_DETAILS_LENGTH));
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByRole("heading", { name: "Bug report sent" });
    if (which === "fake") return expect(sent).toEqual([]);
    const { text } = sent[0]!.body as { text: string };
    expect(text).toBe(`${"t".repeat(MAX_TITLE_LENGTH)}\n\n${"d".repeat(MAX_DETAILS_LENGTH)}`);
    expect(text).toHaveLength(MAX_POST_LENGTH);
  });

  test("WEB-08 a Support message is sent and shows its screen", async () => {
    const { sent, user } = openExample({ "POST /support": { status: 201, body: { status: "sent", mailed: true } } });
    await user.click(screen.getByRole("button", { name: "Support" }));
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Help");
    await user.type(screen.getByRole("textbox", { name: "Your email" }), "maya@example.com");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("heading", { name: "Message sent" })).toBeInTheDocument();
    if (which === "fake") return expect(sent).toEqual([]);
    expect(sent.map(({ call, body }) => [call, body])).toEqual([
      ["POST /support", { message: "Help", email: "maya@example.com", installId: INSTALL_ID }],
    ]);
  });

  test("WEB-08 the Next answer control shows only with the fake client", () => {
    openExample();
    expect(screen.queryAllByRole("combobox", { name: "Next answer" })).toHaveLength(which === "fake" ? 1 : 0);
  });
});

test.each([
  ["another server", "https://staging.gitback.us", "https://staging.gitback.us/api/v1"],
  ["an empty value", "", API],
  ["no value", undefined, API],
])("WEB-08 with %s as the base URL the example sends to the right server", async (_, gitbackBaseUrl, api) => {
  const { sent, fetch } = stubbedFetch({ "POST /feedback": WRITTEN }, api);
  vi.stubGlobal("fetch", fetch);
  const user = userEvent.setup();
  render(<App gitbackKey={KEY} gitbackBaseUrl={gitbackBaseUrl} />);
  await user.click(screen.getByRole("button", { name: "Feedback & Bugs" }));
  await user.type(screen.getByRole("textbox", { name: "Title" }), "Hi");
  await user.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByRole("heading", { name: "Feature request sent" });
  expect(sent.map(({ call }) => call)).toEqual(["POST /feedback"]);
});
