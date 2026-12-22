import { describe, expect, test } from "vitest";
import { memoryStorage } from "../test/fake-board.ts";
import { INSTALL_ID_STORAGE_KEY, USER_ID_STORAGE_KEY, createGitbackClient } from "./index.ts";

const KEY = "pk_test_board";
const INSTALL_ID = "install-1";
const EMAIL = "maya@example.com";
const BUG = { text: "The board jumps back", appVersion: "1.4.2", os: "macOS 27.2" };
const POSTED = { id: "D_1", status: "written", link: "https://gitback.us/b/acme/app/feedback/1" };

const screenshot = () => new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });

type Sent = { method: string; url: string; authorization: string | null; contentType: string | null; body: Record<string, unknown> };

async function bodyOf(request: Request): Promise<Record<string, unknown>> {
  if (request.headers.get("content-type")?.startsWith("multipart/form-data")) return Object.fromEntries(await request.formData());
  return (await request.json()) as Record<string, unknown>;
}

async function stubbedClient(status: number, answer: unknown, { userId }: { userId?: string } = {}) {
  const sent: Sent[] = [];
  const storage = memoryStorage();
  await storage.set(INSTALL_ID_STORAGE_KEY, INSTALL_ID);
  if (userId) await storage.set(USER_ID_STORAGE_KEY, userId);
  const fetch = async (request: Request) => {
    sent.push({
      method: request.method,
      url: request.url,
      authorization: request.headers.get("authorization"),
      contentType: request.headers.get("content-type")?.split(";")[0] ?? null,
      body: await bodyOf(request),
    });
    return Response.json(answer, { status });
  };
  return { sent, client: createGitbackClient({ key: KEY, storage, fetch }) };
}

const sentTo = (path: string, contentType: string, method = "POST") => ({
  method,
  url: `https://gitback.us/api/v1${path}`,
  authorization: `Bearer ${KEY}`,
  contentType,
});

async function expectScreenshot(value: unknown) {
  expect(value).toBeInstanceOf(File);
  const file = value as File;
  expect(file.type).toBe("image/png");
  expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
}

describe("the in-app calls against a stubbed fetch", () => {
  test.each(["feature", "feedback"] as const)("POST-04 a %s without an image goes as JSON, with my email only when I give one", async (kind) => {
    const { client, sent } = await stubbedClient(201, POSTED);
    const post = { kind, title: "Export to CSV", body: "For people outside the team" };
    expect(await client.feedback(post)).toEqual({ ok: true, data: POSTED });
    await client.feedback({ ...post, email: EMAIL });
    expect(sent).toEqual([
      { ...sentTo("/feedback", "application/json"), body: { ...post, installId: INSTALL_ID } },
      { ...sentTo("/feedback", "application/json"), body: { ...post, installId: INSTALL_ID, email: EMAIL } },
    ]);
  });

  test.each(["feature", "feedback"] as const)("POST-04 a %s with an image goes as a form, with my email only when I give one", async (kind) => {
    const { client, sent } = await stubbedClient(201, POSTED);
    const post = { kind, title: "Export to CSV" };
    await client.feedback({ ...post, screenshot: screenshot() });
    await client.feedback({ ...post, screenshot: screenshot(), email: EMAIL });
    expect(sent).toEqual([
      { ...sentTo("/feedback", "multipart/form-data"), body: { ...post, installId: INSTALL_ID, screenshot: expect.anything() } },
      { ...sentTo("/feedback", "multipart/form-data"), body: { ...post, installId: INSTALL_ID, email: EMAIL, screenshot: expect.anything() } },
    ]);
    for (const { body } of sent) await expectScreenshot(body.screenshot);
  });

  test("BUG-01 a bug goes as a form, with an image and an email only when I give them", async () => {
    const { client, sent } = await stubbedClient(201, POSTED);
    await client.bugs(BUG);
    await client.bugs({ ...BUG, email: EMAIL });
    await client.bugs({ ...BUG, screenshot: screenshot() });
    await client.bugs({ ...BUG, email: EMAIL, screenshot: screenshot() });
    const form = sentTo("/bugs", "multipart/form-data");
    expect(sent).toEqual([
      { ...form, body: { ...BUG, installId: INSTALL_ID } },
      { ...form, body: { ...BUG, installId: INSTALL_ID, email: EMAIL } },
      { ...form, body: { ...BUG, installId: INSTALL_ID, screenshot: expect.anything() } },
      { ...form, body: { ...BUG, installId: INSTALL_ID, email: EMAIL, screenshot: expect.anything() } },
    ]);
    await expectScreenshot(sent[2]?.body.screenshot);
    await expectScreenshot(sent[3]?.body.screenshot);
  });

  test("SUP-01 a Support message goes with my email, my install id and my user id", async () => {
    const { client, sent } = await stubbedClient(201, { status: "sent", mailed: true }, { userId: "user-7" });
    const message = { message: "I was charged twice", email: EMAIL };
    expect(await client.support(message)).toEqual({ ok: true, data: { status: "sent", mailed: true } });
    expect(sent).toEqual([{ ...sentTo("/support", "application/json"), body: { ...message, installId: INSTALL_ID, userId: "user-7" } }]);
  });

  test("POST-05 I add an email to a post I sent and take it off, from the same install", async () => {
    const { client, sent } = await stubbedClient(200, { id: "D_1", email: true }, { userId: "user-7" });
    expect(await client["feedback-email-post"]({ postId: "D_1", email: EMAIL })).toEqual({ ok: true, data: { id: "D_1", email: true } });
    await client["feedback-email-delete"]({ postId: "D_1" });
    expect(sent).toEqual([
      { ...sentTo("/feedback/email", "application/json"), body: { postId: "D_1", email: EMAIL, installId: INSTALL_ID } },
      { ...sentTo("/feedback/email", "application/json", "DELETE"), body: { postId: "D_1", installId: INSTALL_ID } },
    ]);
  });

  test.each([
    [404, "support_off", "support-off"],
    [401, "unauthorized", "unauthorized"],
    [429, "rate_limited", "capped"],
    [400, "invalid_email", "invalid"],
    [503, "unavailable", "server"],
  ])("SUP-01 Support answering %i %s reaches the caller as %s", async (status, code, kind) => {
    const { client } = await stubbedClient(status, { error: "Refused", code });
    expect(await client.support({ message: "Help", email: EMAIL })).toEqual({ ok: false, error: { kind, status, message: "Refused" } });
  });

  test.each([
    [401, "unauthorized"],
    [413, "too-large"],
    [415, "unsupported-type"],
    [429, "capped"],
    [503, "server"],
  ])("POST-04 a feature request answering %i reaches the caller as %s", async (status, kind) => {
    const { client } = await stubbedClient(status, { error: "Refused" });
    const result = await client.feedback({ kind: "feature", title: "Export", screenshot: screenshot() });
    expect(result).toEqual({ ok: false, error: { kind, status, message: "Refused" } });
  });
});
