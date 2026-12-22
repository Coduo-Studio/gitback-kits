import type { GitbackErrorKind, PostStatus } from "@gitback/core";

export type FailureKind =
  | "rate-limited"
  | "bad-key"
  | "board-unavailable"
  | "feedback-off"
  | "roadmap-off"
  | "support-off"
  | "held-for-review"
  | "dropped"
  | "item-gone"
  | "network"
  | "storage"
  | "server"
  | "image-rejected"
  | "screenshot-unreadable"
  | "invalid";

export const FAILURE_LINES = {
  "rate-limited": "Too many posts right now. Try again in a little while.",
  "bad-key": "This app's Gitback key isn't valid.",
  "board-unavailable": "This Board isn't available right now.",
  "feedback-off": "Feedback is turned off on this Board.",
  "roadmap-off": "The Roadmap is turned off on this Board.",
  "support-off": "Support is turned off on this Board.",
  "held-for-review": "Thanks. Your post is held for review before it shows on the Board.",
  dropped: "The Board couldn't save this. Try again later.",
  "item-gone": "This item is no longer on the Board.",
  server: "Gitback had a problem. Try again in a little while.",
  network: "Couldn't reach Gitback. Check your connection and try again.",
  storage: "Couldn't read this app's storage on your device. Try again.",
  "image-rejected": "The screenshot was rejected. Remove it and send again.",
  "screenshot-unreadable": "The screenshot couldn't be read. Remove it and send again.",
  invalid: "Something is missing. Check your text and try again.",
} as const satisfies Record<FailureKind, string>;

const FAILURE_BY_ERROR_KIND = {
  capped: "rate-limited",
  unauthorized: "bad-key",
  unpublished: "board-unavailable",
  unclaimed: "board-unavailable",
  "feedback-off": "feedback-off",
  "roadmap-off": "roadmap-off",
  "support-off": "support-off",
  "no-item": "item-gone",
  network: "network",
  storage: "storage",
  server: "server",
  "too-large": "image-rejected",
  "unsupported-type": "image-rejected",
  invalid: "invalid",
} as const satisfies Record<GitbackErrorKind, FailureKind>;

export function failureOf(error: { kind: GitbackErrorKind }): FailureKind {
  return FAILURE_BY_ERROR_KIND[error.kind];
}

export function failureOfStatus(status: PostStatus): FailureKind | null {
  if (status === "held") return "held-for-review";
  if (status === "dropped") return "dropped";
  return null;
}
