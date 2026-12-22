import { setupServer } from "msw/node";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { FAKE_BASE_URL, createFakeBoard, memoryStorage, type FakeBoard } from "../test/fake-board.ts";
import { createGitbackClient, type GitbackClient, type GitbackResult, type GitbackStorage, type OperationId } from "./index.ts";

const STAGING_TARGET = "staging";
const LOCAL_KEY = "pk_test_board";
const ONE_PIXEL_PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  (char) => char.charCodeAt(0),
);

const live = process.env.GITBACK_TARGET === STAGING_TARGET;
const liveBaseUrl = process.env.GITBACK_BASE_URL;
const liveKey = process.env.GITBACK_KEY;
if (live && (!liveBaseUrl || !liveKey)) throw new Error("Set GITBACK_BASE_URL and GITBACK_KEY to run the journeys against staging");

const run = `${live ? STAGING_TARGET : "local"} journey ${Date.now()}`;
const server = setupServer();
let fake: FakeBoard | undefined;

function useBoard(options: { postCap?: number } = {}) {
  fake = createFakeBoard({ key: LOCAL_KEY, ...options });
  server.resetHandlers(...fake.handlers);
  return fake.board;
}

function client({ storage = memoryStorage(), key }: { storage?: GitbackStorage; key?: string } = {}): GitbackClient {
  if (live) return createGitbackClient({ key: liveKey ?? "", baseUrl: liveBaseUrl, storage });
  return createGitbackClient({ key: key ?? LOCAL_KEY, baseUrl: FAKE_BASE_URL, storage });
}

function dataOf<Op extends OperationId>(result: GitbackResult<Op>) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error.kind} (${result.error.status}): ${result.error.message}`);
  return result.data;
}

function errorOf<Op extends OperationId>(result: GitbackResult<Op>) {
  if (result.ok) throw new Error(`expected an error, got ${JSON.stringify(result.data)}`);
  return result.error;
}

async function postedSubject(gitback: GitbackClient, title: string, q: string) {
  dataOf(await gitback.feedback({ title }));
  const { matches } = dataOf(await gitback["feedback-matches"]({ q }));
  const subject = matches.find((match) => match.title === title) ?? matches[0];
  if (!subject) throw new Error(`no match for "${q}" to Vote on`);
  return subject;
}

const journey = test;
const serverProvedOnStaging = live ? test.skip : test;

describe(`journeys (${live ? STAGING_TARGET : "msw fake Board"})`, () => {
  beforeAll(() => {
    if (!live) server.listen({ onUnhandledFrame: "error" });
  });
  beforeEach(() => {
    if (!live) useBoard();
  });
  afterAll(() => {
    if (!live) server.close();
  });

  journey("POST-01 I post feedback and it is saved with my install id", async () => {
    const gitback = client();
    const title = `Dark mode for the reader (${run})`;
    const posted = dataOf(await gitback.feedback({ title, body: "The white page is bright at night." }));
    expect(posted.id).toEqual(expect.any(String));
    expect(["written", "held", "dropped"]).toContain(posted.status);
    if (fake) {
      expect(fake.board.items.map((item) => item.title)).toEqual([title]);
      expect(fake.board.installIds).toEqual([await gitback.installId()]);
    }
  });

  serverProvedOnStaging("POST-03 posting past the cap gets capped", async () => {
    useBoard({ postCap: 1 });
    const gitback = client();
    dataOf(await gitback.feedback({ title: "First post" }));
    expect(errorOf(await gitback.feedback({ title: "Second post" }))).toMatchObject({ kind: "capped", status: 429 });
  });

  serverProvedOnStaging("KEY-01 a rotated key is refused", async () => {
    const board = useBoard();
    dataOf(await client().feedback({ title: "Before the rotation" }));
    board.key = "pk_test_rotated";
    expect(errorOf(await client().feedback({ title: "After the rotation" }))).toMatchObject({ kind: "unauthorized", status: 401 });
    dataOf(await client({ key: board.key }).feedback({ title: "With the new key" }));
  });

  serverProvedOnStaging("PRIV-01 on an unpublished Board I can post but cannot see matches, Vote or read the Roadmap", async () => {
    const board = useBoard();
    const gitback = client();
    const { id } = dataOf(await gitback.feedback({ title: "Offline reading" }));
    board.published = false;
    dataOf(await gitback.feedback({ title: "Offline reading, again" }));
    expect(errorOf(await gitback["feedback-matches"]({ q: "offline" })).kind).toBe("unpublished");
    expect(errorOf(await gitback["votes-post"]({ subjectId: id })).kind).toBe("unpublished");
    expect(errorOf(await gitback.roadmap()).kind).toBe("unpublished");
  });

  journey("MATCH-01 I see matching feedback before I post", async () => {
    const gitback = client();
    const title = `Export my notes as a spreadsheet (${run})`;
    dataOf(await gitback.feedback({ title }));
    const { matches } = dataOf(await gitback["feedback-matches"]({ q: "export notes spreadsheet" }));
    for (const match of matches) {
      expect(match).toEqual({
        id: expect.any(String),
        number: expect.any(Number),
        title: expect.any(String),
        kind: expect.stringMatching(/^(bug|feature|feedback)$/),
        votes: { web: expect.any(Number), app: expect.any(Number) },
      });
    }
    if (fake) expect(matches.map((match) => match.title)).toContain(title);
    expect(errorOf(await gitback["feedback-matches"]({ q: "" }))).toMatchObject({ kind: "invalid", status: 400 });
  });

  journey("VOTE-01 I Vote and take it back, and a second Vote from one install counts once", async () => {
    const gitback = client();
    const subject = await postedSubject(gitback, `Sync bookmarks across devices (${run})`, "sync bookmarks devices");

    const cast = dataOf(await gitback["votes-post"]({ subjectId: subject.id }));
    expect(cast.voted).toBe(true);
    expect(cast.votes.app).toBe(subject.votes.app + 1);

    const again = dataOf(await gitback["votes-post"]({ subjectId: subject.id }));
    expect(again.votes.app).toBe(cast.votes.app);

    const retracted = dataOf(await gitback["votes-delete"]({ subjectId: subject.id }));
    expect(retracted.voted).toBe(false);
    expect(retracted.votes.app).toBe(subject.votes.app);

    expect(errorOf(await gitback["votes-post"]({ subjectId: "D_nowhere" }))).toMatchObject({ kind: "no-item", status: 404 });
  });

  journey("BUG-01 a bug with a screenshot is reported with the image", async () => {
    const gitback = client();
    const screenshot = new Blob([ONE_PIXEL_PNG], { type: "image/png" });
    const reported = dataOf(
      await gitback.bugs({ text: `The reader crashes on rotate (${run})`, appVersion: "2.0.1", os: "iOS 26.1", screenshot }),
    );
    expect(reported.id).toEqual(expect.any(String));
    expect(["written", "held", "dropped"]).toContain(reported.status);
    if (fake) {
      const [bug] = fake.board.bugs;
      expect(bug).toMatchObject({ appVersion: "2.0.1", os: "iOS 26.1", installId: await gitback.installId() });
      expect(bug?.screenshot?.type).toBe("image/png");
      expect(new Uint8Array(await (bug?.screenshot as File).arrayBuffer())).toEqual(ONE_PIXEL_PNG);
    }
  });

  journey("KIT-01 identify after a Vote keeps one Vote: same install id on both requests", async () => {
    const storage = memoryStorage();
    const gitback = client({ storage });
    const subject = await postedSubject(gitback, `Widgets on the home screen (${run})`, "widgets home screen");
    const before = fake?.board.installIds.length ?? 0;

    const first = dataOf(await gitback["votes-post"]({ subjectId: subject.id }));
    await gitback.identify(`user-${run}`);
    const second = dataOf(await client({ storage })["votes-post"]({ subjectId: subject.id }));

    expect(second.votes.app).toBe(first.votes.app);
    if (fake) {
      const installId = await gitback.installId();
      expect(fake.board.installIds.slice(before)).toEqual([installId, installId]);
    }
    dataOf(await gitback["votes-delete"]({ subjectId: subject.id }));
  });
});
