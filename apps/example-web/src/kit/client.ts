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

export type PostAnswer = { kind: "written"; url?: string } | { kind: "held" } | { kind: "dropped" } | FailedAnswer;

export type SupportMessage = { message: string; email: string };

export type SupportAnswer = { kind: "sent" } | FailedAnswer;

export type GitbackKitClient = {
  findMatches(title: string): Promise<KitMatch[]>;
  vote(matchId: string): Promise<number>;
  removeVote(matchId: string): Promise<number>;
  post(post: KitPost): Promise<PostAnswer>;
  sendToSupport(message: SupportMessage): Promise<SupportAnswer>;
};
