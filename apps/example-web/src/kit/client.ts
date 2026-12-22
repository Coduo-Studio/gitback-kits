export const MESSAGE_MAX_LENGTH = 5000;
export const MATCHES_QUERY_MAX_LENGTH = 500;

export type PostType = "feature" | "bug" | "feedback";

export type KitMatch = { id: string; title: string; votes: number };

export type KitPost = {
  type: PostType;
  text: string;
  email?: string;
  image?: File;
  appVersion?: string;
  os?: string;
};

export type PostAnswer = { kind: "written"; url: string } | { kind: "held" } | { kind: "dropped" } | { kind: "failed" };

export type SupportMessage = { message: string; email: string };

export type SupportAnswer = { kind: "sent" } | { kind: "failed" };

export type GitbackKitClient = {
  findMatches(text: string): Promise<KitMatch[]>;
  vote(matchId: string): Promise<void>;
  removeVote(matchId: string): Promise<void>;
  post(post: KitPost): Promise<PostAnswer>;
  sendToSupport(message: SupportMessage): Promise<SupportAnswer>;
};
