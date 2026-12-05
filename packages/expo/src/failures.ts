export type FailureKind =
  | "rate-limited"
  | "board-unavailable"
  | "module-unavailable"
  | "held-for-review"
  | "dropped"
  | "network"
  | "image-rejected"
  | "invalid";

export const FAILURE_LINES = {
  "rate-limited": "Too many posts right now. Try again in a little while.",
  "board-unavailable": "This Board isn't available right now.",
  "module-unavailable": "Feedback is turned off on this Board.",
  "held-for-review": "Thanks. Your post is held for review before it shows on the Board.",
  dropped: "The Board couldn't save this. Try again later.",
  network: "Couldn't reach Gitback. Check your connection and try again.",
  "image-rejected": "The screenshot was rejected. Remove it and send again.",
  invalid: "Something is missing. Check your text and try again.",
} as const satisfies Record<FailureKind, string>;

const FAILURE_BY_ERROR_KIND = {
  capped: "rate-limited",
  unauthorized: "board-unavailable",
  unpublished: "board-unavailable",
  "not-found": "module-unavailable",
  network: "network",
  "too-large": "image-rejected",
  "unsupported-type": "image-rejected",
  invalid: "invalid",
} as const satisfies Record<string, FailureKind>;

export function failureOf(error: { kind: keyof typeof FAILURE_BY_ERROR_KIND }): FailureKind {
  return FAILURE_BY_ERROR_KIND[error.kind];
}

export function failureOfStatus(status: "written" | "held" | "dropped"): FailureKind | null {
  if (status === "held") return "held-for-review";
  if (status === "dropped") return "dropped";
  return null;
}
