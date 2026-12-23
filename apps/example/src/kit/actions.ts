export const GITBACK_ACTIONS = ["feedback", "bug", "request", "support"] as const;

export type GitbackAction = (typeof GITBACK_ACTIONS)[number];

export const ACTION_TITLES = {
  feedback: "Send feedback",
  bug: "Report a bug",
  request: "Request a feature",
  support: "Contact support",
} as const satisfies Record<GitbackAction, string>;

export const FEEDBACK_SUPPORT_TITLE = "Feedback & Support";
export const SHAKE_TO_REPORT_LABEL = "Shake to report a bug";

export const QUESTIONS = {
  feedback: "What is on your mind?",
  bug: "What went wrong?",
  request: "What would you like to do?",
  support: "How can we help?",
} as const satisfies Record<GitbackAction, string>;
