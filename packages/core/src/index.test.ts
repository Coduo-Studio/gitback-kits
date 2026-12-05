import { readFileSync } from "node:fs";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { FAKE_BASE_URL, FAKE_ORIGIN, createFakeBoard, memoryStorage } from "../test/fake-board.ts";
import {
  DEFAULT_BASE_URL,
  ERROR_KIND_BY_STATUS,
  INSTALL_ID_STORAGE_KEY,
  USER_ID_STORAGE_KEY,
  createGitbackClient,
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

  test("answers network when the request cannot be made", async () => {
    server.use(http.get(`${FAKE_ORIGIN}/api/v1/roadmap`, () => HttpResponse.error()));
    const result = await createGitbackClient({ key: KEY, baseUrl: FAKE_BASE_URL, storage: memoryStorage() }).roadmap();
    expect(result).toMatchObject({ ok: false, error: { kind: "network", status: null } });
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
