import { http, HttpResponse } from "msw";
import type { components } from "../src/generated/v1.ts";

type Schemas = components["schemas"];
type Item = Schemas["__shared"]["$defs"]["RoadmapItem"];

export const FAKE_ORIGIN = "https://board.gitback.test";
export const FAKE_BASE_URL = `${FAKE_ORIGIN}/api/v1`;
const SCREENSHOT_LIMIT_BYTES = 5 * 1024 * 1024;
const SCREENSHOT_TYPES = ["image/png", "image/jpeg"];

export type ReceivedBug = { text: string; appVersion: string; os: string; installId: string; screenshot: File | null };

export type FakeBoard = ReturnType<typeof createFakeBoard>;

function wordsOf(text: string): string[] {
  return text.toLowerCase().split(/\W+/).filter((word) => word.length > 2);
}

export function createFakeBoard({ key, postCap = 50 }: { key: string; postCap?: number }) {
  const board = {
    key,
    published: true,
    badgeHref: "https://gitback.us/?ref=acme/widgets" as string | null,
    items: [] as Item[],
    voters: new Map<string, Set<string>>(),
    bugs: [] as ReceivedBug[],
    installIds: [] as string[],
    posts: 0,
  };

  const error = (status: number, message: string): Response => HttpResponse.json<Schemas["Error"]>({ error: message }, { status });
  const refused = (request: Request) =>
    request.headers.get("authorization") === `Bearer ${board.key}` ? null : error(401, "Unknown key");
  const hidden = (request: Request) => refused(request) ?? (board.published ? null : error(403, "Board is not published"));
  const capped = () => (board.posts >= postCap ? error(429, "Posting cap is spent") : null);
  const votesOf = (subjectId: string) => ({ web: 0, app: board.voters.get(subjectId)?.size ?? 0 });

  const vote = (voted: boolean) => async ({ request }: { request: Request }) => {
    const blocked = hidden(request);
    if (blocked) return blocked;
    const body = (await request.json()) as Partial<Schemas["VoteRequest"]>;
    if (!body.subjectId || !body.installId) return error(400, "Not a Vote");
    const item = board.items.find((candidate) => candidate.id === body.subjectId);
    if (!item) return error(404, "No such item");
    board.installIds.push(body.installId);
    const voters = board.voters.get(item.id) ?? new Set<string>();
    if (voted) voters.add(body.installId);
    else voters.delete(body.installId);
    board.voters.set(item.id, voters);
    item.votes = votesOf(item.id);
    return HttpResponse.json<Schemas["VoteResponse"]>({ subjectId: item.id, voted, votes: item.votes });
  };

  const handlers = [
    http.post(`${FAKE_ORIGIN}/api/v1/feedback`, async ({ request }) => {
      const blocked = refused(request) ?? capped();
      if (blocked) return blocked;
      const body = (await request.json()) as Partial<Schemas["FeedbackRequest"]>;
      if (!body.title || !body.installId) return error(400, "Not a feedback post");
      board.posts += 1;
      board.installIds.push(body.installId);
      const id = `D_${board.posts}`;
      board.items.push({ id, number: board.posts, title: body.title, status: "open", votes: { web: 0, app: 0 } });
      return HttpResponse.json<Schemas["FeedbackResponse"]>({ id, status: "written" }, { status: 201 });
    }),
    http.get(`${FAKE_ORIGIN}/api/v1/feedback/matches`, ({ request }) => {
      const blocked = hidden(request);
      if (blocked) return blocked;
      const q = new URL(request.url).searchParams.get("q");
      if (!q) return error(400, "No q");
      const wanted = wordsOf(q);
      const matches = board.items
        .filter((item) => wordsOf(item.title).some((word) => wanted.includes(word)))
        .map(({ id, number, title, votes }) => ({ id, number, title, kind: "feedback" as const, votes }));
      return HttpResponse.json<Schemas["MatchesResponse"]>({ matches });
    }),
    http.get(`${FAKE_ORIGIN}/api/v1/roadmap`, ({ request }) => {
      const blocked = hidden(request);
      if (blocked) return blocked;
      return HttpResponse.json<Schemas["RoadmapResponse"]>({ items: board.items });
    }),
    http.get(`${FAKE_ORIGIN}/api/v1/badge`, ({ request }) => refused(request) ?? HttpResponse.json<Schemas["BadgeResponse"]>({ href: board.badgeHref })),
    http.post(`${FAKE_ORIGIN}/api/v1/votes`, vote(true)),
    http.delete(`${FAKE_ORIGIN}/api/v1/votes`, vote(false)),
    http.post(`${FAKE_ORIGIN}/api/v1/bugs`, async ({ request }) => {
      const blocked = refused(request) ?? capped();
      if (blocked) return blocked;
      const form = await request.formData();
      const field = (name: string) => form.get(name);
      const [text, appVersion, os, installId] = ["text", "appVersion", "os", "installId"].map(field);
      if (typeof text !== "string" || typeof appVersion !== "string" || typeof os !== "string" || typeof installId !== "string")
        return error(400, "Not a bug report");
      const screenshot = field("screenshot");
      if (screenshot !== null && typeof screenshot !== "string") {
        if (screenshot.size > SCREENSHOT_LIMIT_BYTES) return error(413, "Screenshot is over 5 MB");
        if (!SCREENSHOT_TYPES.includes(screenshot.type)) return error(415, "Screenshot is not a PNG or JPEG");
      }
      board.posts += 1;
      board.installIds.push(installId);
      board.bugs.push({ text, appVersion, os, installId, screenshot: typeof screenshot === "string" ? null : screenshot });
      return HttpResponse.json<Schemas["BugResponse"]>({ id: `I_${board.posts}`, status: "written" }, { status: 201 });
    }),
  ];

  return { board, handlers };
}

export function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    get: async (name: string) => values.get(name) ?? null,
    set: async (name: string, value: string) => {
      values.set(name, value);
    },
  };
}
