import { readFileSync } from "node:fs";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { FAKE_BASE_URL, FAKE_ORIGIN, createFakeBoard, memoryStorage } from "../test/fake-board.ts";
import {
  DEFAULT_BASE_URL,
  EMAIL_PATTERN,
  ERROR_KIND_BY_STATUS,
  INSTALL_ID_STORAGE_KEY,
  MAX_APP_VERSION_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_OS_LENGTH,
  MAX_POST_LENGTH,
  MAX_QUERY_LENGTH,
  MAX_SUPPORT_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
  SEND_TIMEOUT_MS,
  USER_ID_STORAGE_KEY,
  createGitbackClient,
  isEmail,
  titleAndBody,
} from "./index.ts";

type SpecOperation = { operationId: string; responses: Record<string, unknown> };
const spec = JSON.parse(readFileSync(new URL("../spec/openapi.json", import.meta.url), "utf8")) as {
  paths: Record<string, Record<string, SpecOperation>>;
};
const specOperations = Object.values(spec.paths).flatMap((methods) => Object.values(methods));
const KEY = "pk_test_board";
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function boardClient(storage = memoryStorage()) {
  server.use(...createFakeBoard({ key: KEY }).handlers);
  return createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage });
}

describe("createGitbackClient", () => {
  test("has one method per operationId in the pinned spec", () => {
    const client = createGitbackClient({ key: KEY, storage: memoryStorage() });
    for (const { operationId } of specOperations) expect(client).toHaveProperty([operationId], expect.any(Function));
    expect(Object.keys(ERROR_KIND_BY_STATUS).sort()).toEqual(specOperations.map((op) => op.operationId).sort());
  });

  test("names an error kind for each error response the spec documents, and no other", () => {
    for (const { operationId, responses } of specOperations) {
      const documented = Object.keys(responses).filter((status) => Number(status) >= 400);
      expect(Object.keys(ERROR_KIND_BY_STATUS[operationId as keyof typeof ERROR_KIND_BY_STATUS])).toEqual(documented);
    }
  });

  test("the length limits are the pinned spec's", () => {
    const { schemas } = (spec as unknown as { components: { schemas: Record<string, { properties: Record<string, { maxLength?: number }> }> } }).components;
    const limit = (schema: string, field: string) => schemas[schema]?.properties[field]?.maxLength;
    expect(MAX_TITLE_LENGTH).toBe(limit("FeedbackRequest", "title"));
    expect(MAX_POST_LENGTH).toBe(limit("FeedbackRequest", "body"));
    expect(MAX_POST_LENGTH).toBe(limit("BugRequest", "text"));
    expect(MAX_SUPPORT_MESSAGE_LENGTH).toBe(limit("SupportRequest", "message"));
    expect(MAX_APP_VERSION_LENGTH).toBe(limit("BugRequest", "appVersion"));
    expect(MAX_OS_LENGTH).toBe(limit("BugRequest", "os"));
    const matches = spec.paths["/api/v1/feedback/matches"]?.get as unknown as { parameters: { schema: { maxLength: number } }[] };
    expect(MAX_QUERY_LENGTH).toBe(matches.parameters[0]?.schema.maxLength);
  });

  test.each(["FeedbackRequest", "BugRequest", "SupportRequest"])("the email check is the pinned spec's for %s", (schema) => {
    const { schemas } = (spec as unknown as { components: { schemas: Record<string, { properties: { email: { pattern: string; maxLength: number } } }> } })
      .components;
    const email = schemas[schema]?.properties.email;
    expect(EMAIL_PATTERN.source).toBe(new RegExp(email?.pattern ?? "").source);
    expect(MAX_EMAIL_LENGTH).toBe(email?.maxLength);
  });

  test("isEmail takes a dotted domain up to the length limit and nothing else", () => {
    const domain = "@example.com";
    const longest = `${"m".repeat(MAX_EMAIL_LENGTH - domain.length)}${domain}`;
    expect(["maya@example.com", "maya+app@mail.example.co", longest].filter((address) => !isEmail(address))).toEqual([]);
    expect(["", "maya", "maya@work", "maya..b@example.com", `m${longest}`].filter(isEmail)).toEqual([]);
  });

  test("titleAndBody makes the first line the title, and a first line over the limit is clipped with the whole text as the body", () => {
    expect(titleAndBody("  Export to CSV\n\nFor people outside  ")).toEqual({ title: "Export to CSV", body: "For people outside" });
    expect(titleAndBody("Export to CSV")).toEqual({ title: "Export to CSV" });
    const long = "word ".repeat(60).trim();
    const { title, body } = titleAndBody(long);
    expect(title.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
    expect(title).toMatch(/word…$/);
    expect(body).toBe(long);
  });

  test("sends every request through the fetch I pass in", async () => {
    const seen: string[] = [];
    const fetch = async (request: Request) => {
      seen.push(`${request.method} ${request.url}`);
      return Response.json({ items: [] });
    };
    const client = createGitbackClient({ key: KEY, storage: memoryStorage(), fetch });

    const result = await client.roadmap();

    expect(seen).toEqual(["GET https://gitback.us/api/v1/roadmap"]);
    expect(result).toEqual({ ok: true, data: { items: [] } });
  });

  test("BADGE-01 badge() answers the Board's Powered by Gitback.us link, or null when its Plan drops it", async () => {
    const { board, handlers } = createFakeBoard({ key: KEY });
    server.use(...handlers);
    const client = createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage: memoryStorage() });
    expect(await client.badge()).toEqual({ ok: true, data: { href: "https://gitback.us/?ref=acme/widgets" } });
    board.badgeHref = null;
    expect(await client.badge()).toEqual({ ok: true, data: { href: null } });
    const stranger = createGitbackClient({ key: "pk_other", baseUrl: FAKE_BASE_URL, storage: memoryStorage() });
    expect(await stranger.badge()).toMatchObject({ ok: false, error: { kind: "unauthorized", status: 401 } });
  });

  test("defaults baseUrl to gitback.us /api/v1 and sends the key as a bearer token", async () => {
    let seen: { url: string; authorization: string | null } | undefined;
    server.use(
      http.get("https://gitback.us/api/v1/roadmap", ({ request }) => {
        seen = { url: request.url, authorization: request.headers.get("authorization") };
        return HttpResponse.json({ items: [] });
      }),
    );
    const result = await createGitbackClient({ key: KEY, storage: memoryStorage() }).roadmap();
    expect(DEFAULT_BASE_URL).toBe("https://gitback.us/api/v1");
    expect(result).toEqual({ ok: true, data: { items: [] } });
    expect(seen).toEqual({ url: "https://gitback.us/api/v1/roadmap", authorization: `Bearer ${KEY}` });
  });

  test("makes a random install id on first use, stores it, and a second client on the same storage reuses it", async () => {
    const storage = memoryStorage();
    const first = await boardClient(storage).installId();
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(storage.values.get(INSTALL_ID_STORAGE_KEY)).toBe(first);
    expect(await boardClient(storage).installId()).toBe(first);
    expect(await boardClient().installId()).not.toBe(first);
  });

  test("makes one install id when the first requests race", async () => {
    const storage = memoryStorage();
    const client = boardClient(storage);
    const ids = await Promise.all([client.installId(), client.installId(), client.installId()]);
    expect(new Set(ids).size).toBe(1);
  });

  test("identify stores the user id through storage and keeps the install id", async () => {
    const storage = memoryStorage();
    const client = boardClient(storage);
    const installId = await client.installId();
    await client.identify("user-7");
    expect(storage.values.get(USER_ID_STORAGE_KEY)).toBe("user-7");
    expect(await client.installId()).toBe(installId);
  });

  test("KIT-01 after identify, POST feedback, bugs and votes send the user id beside the install id, and not before", async () => {
    const bodies: Record<string, unknown>[] = [];
    const saved = (status: number, data: Record<string, unknown>) => HttpResponse.json(data, { status });
    server.use(
      http.post(`${FAKE_ORIGIN}/api/v1/feedback`, async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return saved(201, { id: "D_1", status: "written" });
      }),
      http.post(`${FAKE_ORIGIN}/api/v1/bugs`, async ({ request }) => {
        bodies.push(Object.fromEntries(await request.formData()));
        return saved(201, { id: "I_1", status: "written" });
      }),
      http.post(`${FAKE_ORIGIN}/api/v1/votes`, async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return saved(200, { subjectId: "D_1", voted: true, votes: { web: 0, app: 1 } });
      }),
    );
    const client = createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage: memoryStorage() });
    const sendAll = async () => {
      await client.feedback({ title: "Hi" });
      await client.bugs({ text: "Crash", appVersion: "1.0", os: "iOS 26" });
      await client["votes-post"]({ subjectId: "D_1" });
    };
    const installId = await client.installId();

    await sendAll();
    expect(bodies).toHaveLength(3);
    for (const body of bodies.splice(0)) {
      expect(body.installId).toBe(installId);
      expect(body).not.toHaveProperty("userId");
    }

    await client.identify("user-7");
    await sendAll();
    expect(bodies).toHaveLength(3);
    for (const body of bodies) expect(body).toMatchObject({ installId, userId: "user-7" });
  });

  test("KIT-01 after signOut, the next post goes without the last user id and keeps the install id", async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post(`${FAKE_ORIGIN}/api/v1/feedback`, async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ id: "D_1", status: "written" }, { status: 201 });
      }),
    );
    const storage = memoryStorage();
    const client = createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage });
    const installId = await client.installId();
    await client.identify("user-7");

    await client.signOut();
    await client.feedback({ title: "Hi" });

    expect(bodies).toEqual([{ title: "Hi", installId }]);
    expect(storage.values.get(USER_ID_STORAGE_KEY)).toBeFalsy();
  });

  test("a storage failure while reading the install id comes back as a storage result, not a throw", async () => {
    const broken = { get: async () => Promise.reject(new Error("Keychain locked")), set: async () => undefined };
    const client = createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage: broken });
    const storageFailure = { ok: false, error: { kind: "storage", status: null, message: "Error: Keychain locked" } };
    expect(await client.feedback({ title: "Hi" })).toEqual(storageFailure);
    expect(await client.bugs({ text: "Crash", appVersion: "1.0", os: "iOS 26" })).toEqual(storageFailure);
    expect(await client["votes-post"]({ subjectId: "D_1" })).toEqual(storageFailure);
    expect(await client["votes-delete"]({ subjectId: "D_1" })).toEqual(storageFailure);
  });

  test("a 404 names the Module that is off: feedback-off on matches, roadmap-off on the Roadmap", async () => {
    server.use(
      http.get(`${FAKE_ORIGIN}/api/v1/feedback/matches`, () => HttpResponse.json({ error: "Off" }, { status: 404 })),
      http.get(`${FAKE_ORIGIN}/api/v1/roadmap`, () => HttpResponse.json({ error: "Off" }, { status: 404 })),
    );
    const client = createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage: memoryStorage() });
    expect(await client["feedback-matches"]({ q: "dark" })).toMatchObject({ ok: false, error: { kind: "feedback-off", status: 404 } });
    expect(await client.roadmap()).toMatchObject({ ok: false, error: { kind: "roadmap-off", status: 404 } });
  });

  test("answers network when the request cannot be made", async () => {
    server.use(http.get(`${FAKE_ORIGIN}/api/v1/roadmap`, () => HttpResponse.error()));
    const result = await createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage: memoryStorage() }).roadmap();
    expect(result).toMatchObject({ ok: false, error: { kind: "network", status: null } });
  });

  test("answers network and cancels the request when a send stalls past SEND_TIMEOUT_MS", async () => {
    vi.useFakeTimers();
    try {
      const signals: AbortSignal[] = [];
      const stalled = (request: Request) => {
        signals.push(request.signal);
        return new Promise<Response>(() => {});
      };
      const client = createGitbackClient({ key: KEY, storage: memoryStorage(), fetch: stalled });
      const answer = client.support({ message: "Help", email: "maya@example.com" });
      await vi.advanceTimersByTimeAsync(SEND_TIMEOUT_MS - 1);
      expect(signals.map((signal) => signal.aborted)).toEqual([false]);
      await vi.advanceTimersByTimeAsync(1);
      expect(await answer).toMatchObject({ ok: false, error: { kind: "network", status: null } });
      expect(signals.map((signal) => signal.aborted)).toEqual([true]);
    } finally {
      vi.useRealTimers();
    }
  });

  test("answers server, with the status, for a response the spec does not document", async () => {
    server.use(http.get(`${FAKE_ORIGIN}/api/v1/roadmap`, () => HttpResponse.json({ error: "Down" }, { status: 503 })));
    const result = await createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage: memoryStorage() }).roadmap();
    expect(result).toEqual({ ok: false, error: { kind: "server", status: 503, message: "Down" } });
  });

  test("answers unclaimed for a 403 on a write, and no-item for a 404 on a Vote", async () => {
    const unclaimed = () => HttpResponse.json({ error: "Board is no longer claimed" }, { status: 403 });
    server.use(
      http.post(`${FAKE_ORIGIN}/api/v1/feedback`, unclaimed),
      http.post(`${FAKE_ORIGIN}/api/v1/bugs`, unclaimed),
      http.post(`${FAKE_ORIGIN}/api/v1/votes`, () => HttpResponse.json({ error: "No such item" }, { status: 404 })),
    );
    const client = createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage: memoryStorage() });
    expect(await client.feedback({ title: "Hi" })).toMatchObject({ ok: false, error: { kind: "unclaimed", status: 403 } });
    expect(await client.bugs({ text: "Crash", appVersion: "1.0", os: "iOS 26" })).toMatchObject({
      ok: false,
      error: { kind: "unclaimed", status: 403 },
    });
    expect(await client["votes-post"]({ subjectId: "D_gone" })).toMatchObject({ ok: false, error: { kind: "no-item", status: 404 } });
  });

  test("maps a documented error to its kind with the server's message", async () => {
    const client = createGitbackClient({ key: "pk_wrong", baseUrl: FAKE_BASE_URL, storage: memoryStorage() });
    server.use(...createFakeBoard({ key: KEY }).handlers);
    expect(await client.feedback({ title: "Hi" })).toEqual({
      ok: false,
      error: { kind: "unauthorized", status: 401, message: "Unknown key" },
    });
  });

  test("sends a screenshot over 5 MB and gets too-large, and a GIF gets unsupported-type", async () => {
    const client = boardClient();
    const fields = { text: "Crash", appVersion: "1.0", os: "Android 16" };
    const big = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" });
    const gif = new Blob([new Uint8Array(4)], { type: "image/gif" });
    expect(await client.bugs({ ...fields, screenshot: big })).toMatchObject({ ok: false, error: { kind: "too-large" } });
    expect(await client.bugs({ ...fields, screenshot: gif })).toMatchObject({ ok: false, error: { kind: "unsupported-type" } });
    expect(await client.bugs(fields)).toMatchObject({ ok: true });
  });
});
