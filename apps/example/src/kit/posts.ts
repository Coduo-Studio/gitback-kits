import { MAX_POST_LENGTH, MAX_SUPPORT_MESSAGE_LENGTH, MAX_TITLE_LENGTH, titleAndBody, type GitbackClient, type GitbackErrorKind, type GitbackResult } from "@gitback/core";
import { nativeApplicationVersion } from "expo-application";
import { Platform } from "react-native";
import type { GitbackAction } from "./actions";
import { screenshotBlob, type Screenshot } from "./screenshot";

export type Draft = { title: string; details: string; screenshot: Screenshot | null };

export type Failure = "refused" | "over-limit" | "offline";

export type SavedPost = { kind: "posted"; id: string; title: string; link?: string } | { kind: "held"; id: string; title: string };

export type FailedSend = { kind: "failed"; failure: Failure };

export type Answer = SavedPost | FailedSend;

export const FAILURE_LINES = {
  refused: "Couldn't post this. Try rewording it.",
  "over-limit": "Couldn't post this right now. Try again later.",
  offline: "Couldn't send. Try again.",
} as const satisfies Record<Failure, string>;

export const UNKNOWN_APP_VERSION = "unknown";
export const appVersion = () => nativeApplicationVersion ?? UNKNOWN_APP_VERSION;
export const osName = () => `${Platform.OS} ${Platform.Version}`;

const BLANK_LINE = "\n\n";
const roomBeside = (other: string) => Math.max(0, MAX_POST_LENGTH - BLANK_LINE.length - other.length);

export function fieldLimits(action: GitbackAction, { title, details }: Pick<Draft, "title" | "details">): { title: number; details: number } {
  if (action === "support") return { title: MAX_SUPPORT_MESSAGE_LENGTH, details: 0 };
  if (action === "bug") return { title: details ? roomBeside(details) : MAX_POST_LENGTH, details: roomBeside(title) };
  return { title: MAX_TITLE_LENGTH, details: MAX_POST_LENGTH };
}

const failed = (failure: Failure): FailedSend => ({ kind: "failed", failure });
const failureOf = (error: { kind: GitbackErrorKind }): Failure => (error.kind === "capped" ? "over-limit" : "offline");
const oneLine = (text: string) => text.trim().replace(/\s*\n\s*/g, " ");

const wholeText = (title: string, details: string) => (details ? `${title}${BLANK_LINE}${details}` : title);

function feedbackText(title: string, details: string): { title: string; body?: string } {
  if (title.length > MAX_TITLE_LENGTH) return { title: titleAndBody(oneLine(title)).title, body: wholeText(title, details) };
  return details ? { title: oneLine(title), body: details } : { title: oneLine(title) };
}

export function fitsAction(action: GitbackAction, draft: Pick<Draft, "title" | "details">): boolean {
  if (action === "support") return draft.title.trim().length <= MAX_SUPPORT_MESSAGE_LENGTH;
  const [title, details] = [draft.title.trim(), draft.details.trim()];
  const longest = action === "bug" ? wholeText(title, details) : (feedbackText(title, details).body ?? "");
  return longest.length <= MAX_POST_LENGTH;
}

async function post(draft: Draft, request: (title: string, details: string, attachment: { screenshot?: Blob }) => Promise<GitbackResult<"feedback" | "bugs">>): Promise<Answer> {
  const title = draft.title.trim();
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
  return status === "held" ? { kind: "held", id, title: oneLine(title) } : { kind: "posted", id, title: oneLine(title), link };
}

const sendFeedbackOf = (kind: "feedback" | "feature") => (client: GitbackClient, draft: Draft) =>
  post(draft, (title, details, attachment) => client.feedback({ kind, ...feedbackText(title, details), ...attachment }));

export const sendFeedback = sendFeedbackOf("feedback");
export const sendRequest = sendFeedbackOf("feature");

export const sendBug = (client: GitbackClient, draft: Draft) =>
  post(draft, (title, details, attachment) =>
    client.bugs({ text: wholeText(title, details), appVersion: appVersion(), os: osName(), ...attachment }),
  );

export type SentSupport = { email: string; mailed: boolean };

export async function sendSupport(client: GitbackClient, draft: { message: string; email: string }): Promise<SentSupport | FailedSend> {
  const email = draft.email.trim();
  const result = await client.support({ message: draft.message.trim(), email });
  return result.ok ? { email, mailed: result.data.mailed } : failed(failureOf(result.error));
}
