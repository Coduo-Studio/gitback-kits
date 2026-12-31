import type { GitbackKitClient, KitMatch, PostAnswer } from "./client";

export type NextAnswer = "sent" | "held" | "dropped" | "failed";
export const NEXT_ANSWERS: NextAnswer[] = ["sent", "held", "dropped", "failed"];

export const SAMPLE_MATCHES: KitMatch[] = [
  { id: "export-csv", title: "Export a board to CSV", votes: 14 },
  { id: "spreadsheet", title: "Download all items as a spreadsheet", votes: 6 },
  { id: "read-only-copy", title: "Share a read-only copy of a board with people who do not have a GitHub account", votes: 3 },
];

const MENTIONS_EXPORT = /export|csv|spreadsheet|download|share/i;
const FAKE_POST_URL = "https://gitback.us";
export const FAKE_BADGE_HREF = "https://gitback.us/?ref=acme/app";

export type FakeClient = GitbackKitClient & { nextAnswer: NextAnswer; replyEmails: ReadonlyMap<string, string> };

export function createFakeClient({
  matches = (title: string) => (MENTIONS_EXPORT.test(title) ? SAMPLE_MATCHES : []),
}: { matches?: (title: string) => KitMatch[] } = {}): FakeClient {
  const found = new Map<string, KitMatch>();
  const myVotes = new Set<string>();
  const replyEmails = new Map<string, string>();
  let postCount = 0;
  const totalVotes = (matchId: string) => {
    const match = found.get(matchId);
    if (!match) throw new Error(`No match ${matchId} was found before this Vote`);
    return match.votes + (myVotes.has(matchId) ? 1 : 0);
  };
  const postAnswers: Record<NextAnswer, (id: string) => PostAnswer> = {
    sent: (id) => ({ kind: "written", id, url: FAKE_POST_URL }),
    held: (id) => ({ kind: "held", id }),
    dropped: () => ({ kind: "dropped" }),
    failed: () => ({ kind: "failed" }),
  };
  const client: FakeClient = {
    nextAnswer: "sent",
    replyEmails,
    findMatches: async (title) =>
      matches(title).map((match) => {
        found.set(match.id, match);
        return { ...match, votes: totalVotes(match.id) };
      }),
    vote: async (matchId) => {
      myVotes.add(matchId);
      return totalVotes(matchId);
    },
    removeVote: async (matchId) => {
      myVotes.delete(matchId);
      return totalVotes(matchId);
    },
    post: async () => postAnswers[client.nextAnswer](`post-${++postCount}`),
    saveEmail: async ({ postId, email }) => {
      if (client.nextAnswer === "failed") return { kind: "failed" };
      replyEmails.set(postId, email);
      return { kind: "saved" };
    },
    stopEmails: async (postId) => {
      if (client.nextAnswer === "failed") return { kind: "failed" };
      replyEmails.delete(postId);
      return { kind: "stopped" };
    },
    sendToSupport: async () => (client.nextAnswer === "failed" ? { kind: "failed" } : { kind: "sent", mailed: true }),
    badgeHref: async () => FAKE_BADGE_HREF,
  };
  return client;
}
