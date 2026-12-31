import type { BugInput, FeedbackInput, FeedbackMatch as Match, GitbackClient, GitbackResult, OperationId, PostStatus as Status, SupportInput } from "@gitback/core";

type Failure = { kind: string; status: number | null; message: string };

export type FakeClient = ReturnType<typeof createFakeClient>;

function wordsOf(text: string): string[] {
  return text.toLowerCase().split(/\W+/).filter((word) => word.length > 2);
}

export const itemLink = (id: string) => `https://gitback.us/acme/app/feedback/${id}`;

export function createFakeClient() {
  const board = {
    published: true,
    items: [] as (Omit<Match, "kind"> & Partial<Pick<Match, "kind">>)[],
    voted: new Set<string>(),
    posts: [] as FeedbackInput[],
    bugs: [] as BugInput[],
    supportMessages: [] as SupportInput[],
    supportMailed: true,
    emails: new Map<string, string>(),
    searches: [] as string[],
    nextStatus: "written" as Status,
    failures: new Map<OperationId, Failure>(),
    badgeHref: "https://gitback.us/?ref=acme/app" as string | null,
  };

  const failed = <Op extends OperationId>(operationId: Op): GitbackResult<Op> | null => {
    const failure = board.failures.get(operationId);
    if (!failure) return null;
    board.failures.delete(operationId);
    return { ok: false, error: failure } as GitbackResult<Op>;
  };
  const unpublished = { ok: false, error: { kind: "unpublished", status: 403, message: "Board is not published" } } as const;

  const vote = (operationId: "votes-post" | "votes-delete", voted: boolean) => async ({ subjectId }: { subjectId: string }) => {
    const failure = failed(operationId);
    if (failure) return failure;
    if (!board.published) return unpublished;
    const item = board.items.find((candidate) => candidate.id === subjectId);
    if (!item) return { ok: false, error: { kind: "no-item", status: 404, message: "No such item" } } as const;
    if (board.voted.has(subjectId) !== voted) item.votes = { ...item.votes, app: item.votes.app + (voted ? 1 : -1) };
    if (voted) board.voted.add(subjectId);
    else board.voted.delete(subjectId);
    return { ok: true, data: { subjectId, voted, votes: item.votes } } as const;
  };

  const client: GitbackClient = {
    badge: async () => failed("badge") ?? { ok: true, data: { href: board.badgeHref } },
    feedback: async (input) => {
      const failure = failed("feedback");
      if (failure) return failure;
      board.posts.push(input);
      const id = `D_${board.posts.length}`;
      board.items.push({ id, number: board.posts.length, title: input.title, votes: { web: 0, app: 0 } });
      return { ok: true, data: { id, status: board.nextStatus, ...(board.nextStatus === "written" ? { link: itemLink(id) } : {}) } };
    },
    "feedback-matches": async ({ q }) => {
      board.searches.push(q);
      const failure = failed("feedback-matches");
      if (failure) return failure;
      if (!board.published) return unpublished;
      const wanted = wordsOf(q);
      const matches = board.items.filter((item) => wordsOf(item.title).some((word) => wanted.includes(word)));
      return { ok: true, data: { matches: matches.map((item) => ({ kind: "feedback", ...item })) } };
    },
    "feedback-email-post": async ({ postId, email }) => {
      const failure = failed("feedback-email-post");
      if (failure) return failure;
      board.emails.set(postId, email);
      return { ok: true, data: { id: postId, email: true } };
    },
    "feedback-email-delete": async ({ postId }) => {
      const failure = failed("feedback-email-delete");
      if (failure) return failure;
      board.emails.delete(postId);
      return { ok: true, data: { id: postId, email: false } };
    },
    support: async (input) => {
      const failure = failed("support");
      if (failure) return failure;
      board.supportMessages.push(input);
      return { ok: true, data: { status: "sent", mailed: board.supportMailed } };
    },
    roadmap: async () => ({ ok: true, data: { items: [] } }),
    "votes-post": vote("votes-post", true),
    "votes-delete": vote("votes-delete", false),
    bugs: async (input) => {
      const failure = failed("bugs");
      if (failure) return failure;
      board.bugs.push(input);
      const id = `I_${board.bugs.length}`;
      return { ok: true, data: { id, status: board.nextStatus, ...(board.nextStatus === "written" ? { link: itemLink(id) } : {}) } };
    },
    installId: async () => "install-1",
    identify: async () => undefined,
    signOut: async () => undefined,
  };

  return { board, client };
}
