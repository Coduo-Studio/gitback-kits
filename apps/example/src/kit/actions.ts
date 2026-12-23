export const GITBACK_ACTIONS = ["feedback", "bug", "request", "support"] as const;

export type GitbackAction = (typeof GITBACK_ACTIONS)[number];

export const ACTION_TITLES = {
  feedback: "Send feedback",
  bug: "Report a bug",
  request: "Request a feature",
  support: "Contact support",
} as const satisfies Record<GitbackAction, string>;
