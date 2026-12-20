import type { GitbackKitClient, KitMatch, PostAnswer } from "./client.ts";

export type NextAnswer = "sent" | "held" | "dropped" | "failed";
export const NEXT_ANSWERS: NextAnswer[] = ["sent", "held", "dropped", "failed"];

export const SAMPLE_MATCHES: KitMatch[] = [
  { id: "export-csv", title: "Export a board to CSV", votes: 14 },
  { id: "spreadsheet", title: "Download all items as a spreadsheet", votes: 6 },
];

const MENTIONS_EXPORT = /export|csv|spreadsheet/i;
const FAKE_POST_URL = "https://gitback.us";

export type FakeClient = GitbackKitClient & { nextAnswer: NextAnswer };

export function createFakeClient({
  matches = (text: string) => (MENTIONS_EXPORT.test(text) ? SAMPLE_MATCHES : []),
}: { matches?: (text: string) => KitMatch[] } = {}): FakeClient {
  const extraVotes = new Map<string, number>();
  const postAnswers: Record<NextAnswer, PostAnswer> = {
    sent: { kind: "written", url: FAKE_POST_URL },
    held: { kind: "held" },
    dropped: { kind: "dropped" },
    failed: { kind: "failed" },
  };
  const client: FakeClient = {
    nextAnswer: "sent",
    findMatches: async (text) =>
      matches(text).map((match) => ({ ...match, votes: match.votes + (extraVotes.get(match.id) ?? 0) })),
    vote: async (matchId) => {
      extraVotes.set(matchId, 1);
    },
    removeVote: async (matchId) => {
      extraVotes.delete(matchId);
    },
    post: async () => postAnswers[client.nextAnswer],
    sendToSupport: async () => (client.nextAnswer === "failed" ? { kind: "failed" } : { kind: "sent" }),
  };
  return client;
}
