import { MAX_POST_LENGTH, MAX_TITLE_LENGTH, type GitbackClient, type GitbackErrorKind, type GitbackResult } from "@gitback/core";
import { nativeApplicationVersion } from "expo-application";
import { Platform } from "react-native";
import { screenshotBlob, type Screenshot } from "./screenshot";

export type Draft = { title: string; details: string; screenshot: Screenshot | null };

export type Failure = "refused" | "over-limit" | "offline";

export type SavedPost = { kind: "posted"; id: string; title: string; link?: string } | { kind: "held"; id: string; title: string };

export type Answer = SavedPost | { kind: "failed"; failure: Failure };

export const FAILURE_LINES = {
  refused: "Couldn't post this. Try rewording it.",
  "over-limit": "Couldn't post this right now. Try again later.",
  offline: "Couldn't send. Try again.",
} as const satisfies Record<Failure, string>;

export const UNKNOWN_APP_VERSION = "unknown";
export const appVersion = () => nativeApplicationVersion ?? UNKNOWN_APP_VERSION;
export const osName = () => `${Platform.OS} ${Platform.Version}`;

const BLANK_LINE = "\n\n";
export const MAX_BUG_DETAILS_LENGTH = MAX_POST_LENGTH - MAX_TITLE_LENGTH - BLANK_LINE.length;

const failed = (failure: Failure): Answer => ({ kind: "failed", failure });
const failureOf = (error: { kind: GitbackErrorKind }): Failure => (error.kind === "capped" ? "over-limit" : "offline");
const oneLine = (text: string) => text.trim().replace(/\s*\n\s*/g, " ");

async function post(draft: Draft, request: (title: string, details: string, attachment: { screenshot?: Blob }) => Promise<GitbackResult<"feedback" | "bugs">>): Promise<Answer> {
  const title = oneLine(draft.title);
  let attachment: { screenshot?: Blob };
  try {
    attachment = draft.screenshot ? { screenshot: await screenshotBlob(draft.screenshot) } : {};
  } catch {
    return failed("offline");
  }
  const result = await request(title, draft.details.trim(), attachment);
  if (!result.ok) return failed(failureOf(result.error));
  const { id, status, link } = result.data;
  if (status === "dropped") return failed("refused");
  return status === "held" ? { kind: "held", id, title } : { kind: "posted", id, title, link };
}

export const sendFeedback = (client: GitbackClient, draft: Draft) =>
  post(draft, (title, details, attachment) => client.feedback({ kind: "feedback", title, ...(details ? { body: details } : {}), ...attachment }));

export const sendBug = (client: GitbackClient, draft: Draft) =>
  post(draft, (title, details, attachment) =>
    client.bugs({ text: details ? `${title}${BLANK_LINE}${details}` : title, appVersion: appVersion(), os: osName(), ...attachment }),
  );
