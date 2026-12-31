import type { GitbackErrorKind } from "@gitback/core";

export type PostType = "feature" | "bug" | "feedback";

export type KitMatch = { id: string; title: string; votes: number };

export type KitPost = {
  type: PostType;
  title: string;
  details?: string;
  image?: File;
  appVersion?: string;
  os?: string;
};

export type FailedAnswer = { kind: "failed"; reason?: GitbackErrorKind };

export class GitbackKitError extends Error {
  constructor(
    readonly reason: GitbackErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "GitbackKitError";
  }
}

export type PostAnswer =
  | { kind: "written"; id: string; url?: string }
  | { kind: "held"; id: string }
  | { kind: "dropped" }
  | FailedAnswer;

export type PostEmail = { postId: string; email: string };

export type SaveEmailAnswer = { kind: "saved" } | FailedAnswer;

export type StopEmailsAnswer = { kind: "stopped" } | FailedAnswer;

export type SupportMessage = { message: string; email: string };

export type SupportAnswer = { kind: "sent"; mailed: boolean } | FailedAnswer;

export type GitbackKitClient = {
  findMatches(title: string): Promise<KitMatch[]>;
  vote(matchId: string): Promise<number>;
  removeVote(matchId: string): Promise<number>;
  post(post: KitPost): Promise<PostAnswer>;
  saveEmail(postEmail: PostEmail): Promise<SaveEmailAnswer>;
  stopEmails(postId: string): Promise<StopEmailsAnswer>;
  sendToSupport(message: SupportMessage): Promise<SupportAnswer>;
  badgeHref(): Promise<string | null>;
};
