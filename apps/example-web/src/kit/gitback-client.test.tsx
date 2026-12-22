import { createGitbackClient, INSTALL_ID_STORAGE_KEY, MAX_APP_VERSION_LENGTH, MAX_OS_LENGTH, MAX_QUERY_LENGTH } from "@gitback/core";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { App } from "../App";
import { createGitbackKitClient } from "./gitback-client";
import { localStorageGitbackStorage } from "./storage";

const KEY = "pk_test_board";
const INSTALL_ID = "install-1";
const API = "https://gitback.us/api/v1";
const POST_URL = "https://gitback.us/b/acme/app/feedback/1";
const WRITTEN = { status: 201, body: { id: "D_1", status: "written", link: POST_URL } };
const NO_MATCHES = { status: 200, body: { matches: [] } };

type Answer = { status: number; body: unknown };
type Answers = Record<string, Answer>;

class JsdomFormRequest {
  readonly method: string;
  readonly headers: Headers;
  readonly body: unknown;
  constructor(
    readonly url: string,
    init: RequestInit,
  ) {
    this.method = init.method ?? "GET";
    this.headers = new Headers(init.headers);
    this.body = init.body;
  }
}

function sentBody(body: unknown): unknown {
  if (body instanceof FormData) return Object.fromEntries(body);
  return typeof body === "string" ? JSON.parse(body) : undefined;
}

function stubbedFetch(answers: Answers) {
  window.localStorage.setItem(INSTALL_ID_STORAGE_KEY, INSTALL_ID);
  vi.stubGlobal("Request", JsdomFormRequest);
  const sent: { call: string; authorization: string | null; isForm: boolean; body: unknown }[] = [];
  const fetch = async ({ method, url: href, headers, body }: Request) => {
    const url = new URL(href);
    const call = `${method} ${url.origin}${url.pathname}`.replace(API, "");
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
    await client.post({ type: "bug", text: "Hi", os: `${os}😀 more`, appVersion: `${appVersion}😀 more` });
    expect(sent.map(({ body }) => body)).toEqual([{ text: "Hi", os, appVersion, installId: INSTALL_ID }]);
  });

  test.each([
    ["held", { kind: "held" }],
    ["dropped", { kind: "dropped" }],
    ["written", { kind: "written", url: undefined }],
  ])("WEB-08 a post saved as %s without a link is never answered as failed", async (status, answer) => {
    const { client } = kitClient({ "POST /feedback": { status: 201, body: { id: "D_1", status } } });
    expect(await client.post({ type: "feature", text: "Export" })).toEqual(answer);
  });

  test.each([
    [404, "support-off"],
    [401, "unauthorized"],
    [429, "capped"],
  ])("WEB-08 Support refused with %i answers failed with the reason %s", async (status, reason) => {
    const { client } = kitClient({ "POST /support": refused(status) });
    expect(await client.sendToSupport({ message: "Help", email: "maya@example.com" })).toEqual({ kind: "failed", reason });
  });

  test("WEB-08 a post refused for its key or the limit answers failed with its own reason", async () => {
    const wrongKey = kitClient({ "POST /feedback": refused(401) });
    const spent = kitClient({ "POST /bugs": refused(429) });
    expect(await wrongKey.client.post({ type: "feedback", text: "Hi" })).toEqual({ kind: "failed", reason: "unauthorized" });
    expect(await spent.client.post({ type: "bug", text: "Hi" })).toEqual({ kind: "failed", reason: "capped" });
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
    ["Feature", "Feature request sent", "POST /feedback", { kind: "feature", title: "Cards jump back" }],
    ["Bug", "Bug report sent", "POST /bugs", { text: "Cards jump back", appVersion: "1.4.2", os: "macOS 27.2" }],
    ["Feedback", "Feedback sent", "POST /feedback", { kind: "feedback", title: "Cards jump back" }],
  ])("WEB-08 a %s with an image and an email is sent and shows its screen", async (tab, title, call, fields) => {
    const { sent, user } = openExample({ [call]: WRITTEN });
    await user.click(screen.getByRole("button", { name: "Feedback & Bugs" }));
    await user.click(screen.getByRole("button", { name: tab }));
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Cards jump back");
    await user.upload(screen.getByLabelText("Image"), new File([new Uint8Array(3)], "shot.png", { type: "image/png" }));
    await user.type(screen.getByRole("textbox", { name: /Email for replies/ }), "maya@example.com");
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
      body: { ...fields, email: "maya@example.com", installId: INSTALL_ID, screenshot: image },
    });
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
