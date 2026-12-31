import createClient from "openapi-fetch";
import type { components, operations, paths } from "./generated/v1.ts";

export type { components, operations, paths };

export const DEFAULT_BASE_URL = "https://gitback.us/api/v1";
export const INSTALL_ID_STORAGE_KEY = "gitback.installId";
export const USER_ID_STORAGE_KEY = "gitback.userId";
const API_PREFIX = "/api/v1";
const NO_USER = "";

export type GitbackStorage = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
};

export type GitbackClientOptions = {
  key: string;
  baseUrl?: string;
  storage: GitbackStorage;
  fetch?: (request: Request) => Promise<Response>;
};

export type OperationId = keyof operations;
type Responses<Op extends OperationId> = operations[Op]["responses"];
type SuccessStatus = 200 | 201;
type ErrorStatus<Op extends OperationId> = Exclude<keyof Responses<Op>, SuccessStatus>;

export const ERROR_KIND_BY_STATUS = {
  badge: { 401: "unauthorized", 503: "server" },
  bugs: { 400: "invalid", 401: "unauthorized", 403: "unclaimed", 413: "too-large", 415: "unsupported-type", 429: "capped", 503: "server" },
  "feedback-email-post": { 400: "invalid", 401: "unauthorized", 404: "no-item", 503: "server" },
  "feedback-email-delete": { 400: "invalid", 401: "unauthorized", 404: "no-item", 503: "server" },
  "feedback-matches": { 400: "invalid", 401: "unauthorized", 403: "unpublished", 404: "feedback-off" },
  feedback: { 400: "invalid", 401: "unauthorized", 403: "unclaimed", 413: "too-large", 415: "unsupported-type", 429: "capped", 503: "server" },
  roadmap: { 401: "unauthorized", 403: "unpublished", 404: "roadmap-off" },
  support: { 400: "invalid", 401: "unauthorized", 404: "support-off", 429: "capped", 503: "server" },
  "votes-post": { 400: "invalid", 401: "unauthorized", 403: "unpublished", 404: "no-item", 429: "capped" },
  "votes-delete": { 400: "invalid", 401: "unauthorized", 403: "unpublished", 404: "no-item", 429: "capped" },
} as const satisfies { [Op in OperationId]: Record<ErrorStatus<Op>, string> };

type KindByStatus<Op extends OperationId> = (typeof ERROR_KIND_BY_STATUS)[Op];
export type ErrorKind<Op extends OperationId> = Op extends OperationId ? KindByStatus<Op>[keyof KindByStatus<Op>] : never;

export type GitbackError<Op extends OperationId> =
  | { kind: ErrorKind<Op>; status: number; message: string }
  | { kind: "server"; status: number; message: string }
  | { kind: "network"; status: null; message: string }
  | { kind: "storage"; status: null; message: string };

export type GitbackErrorKind = GitbackError<OperationId>["kind"];

type SuccessData<Op extends OperationId> = {
  [Status in Extract<keyof Responses<Op>, SuccessStatus>]: Responses<Op>[Status] extends {
    content: { "application/json": infer Data };
  }
    ? Data
    : never;
}[Extract<keyof Responses<Op>, SuccessStatus>];

export type GitbackResult<Op extends OperationId> =
  | { ok: true; data: SuccessData<Op> }
  | { ok: false; error: GitbackError<Op> };

type Schemas = components["schemas"];
export type FeedbackInput = Pick<Schemas["FeedbackRequest"], "kind" | "title" | "body" | "email"> & { screenshot?: Blob };
export type MatchesInput = { q: string };
export type VoteInput = Pick<Schemas["VoteRequest"], "subjectId">;
export type FeedbackMatch = Schemas["__shared"]["$defs"]["FeedbackMatch"];
export type PostStatus = Schemas["FeedbackResponse"]["status"] | Schemas["BugResponse"]["status"];
export type BugInput = Pick<Schemas["BugRequest"], "text" | "appVersion" | "os" | "email"> & { screenshot?: Blob };
export type SupportInput = Pick<Schemas["SupportRequest"], "message" | "email">;
export type PostEmailInput = Pick<Schemas["PostEmailRequest"], "postId"> & { email: string };

export const SEND_TIMEOUT_MS = 30_000;
export const MAX_QUERY_LENGTH = 500;
export const MAX_TITLE_LENGTH = 200;
export const MAX_POST_LENGTH = 5000;
export const MAX_SUPPORT_MESSAGE_LENGTH = 10_000;
export const MAX_APP_VERSION_LENGTH = 50;
export const MAX_OS_LENGTH = 100;
export const MAX_EMAIL_LENGTH = 254;
export const EMAIL_PATTERN = new RegExp(
  String.raw`^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$`,
);

export const isEmail = (text: string): boolean => text.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(text);

const ELLIPSIS = "…";
const TRAILING_HIGH_SURROGATE = /[\uD800-\uDBFF]$/;

export const cutWithoutSplittingEmoji = (text: string, length: number): string => text.slice(0, length).replace(TRAILING_HIGH_SURROGATE, "");

export const matchQuery = (text: string): string => cutWithoutSplittingEmoji(text.trim(), MAX_QUERY_LENGTH);

function clippedTitle(line: string): string {
  const room = cutWithoutSplittingEmoji(line, MAX_TITLE_LENGTH - ELLIPSIS.length);
  const lastSpace = room.lastIndexOf(" ");
  return `${(lastSpace > 0 ? room.slice(0, lastSpace) : room).trimEnd()}${ELLIPSIS}`;
}

export function titleAndBody(text: string): { title: string; body?: string } {
  const whole = text.trim();
  const [firstLine = "", ...rest] = whole.split("\n");
  const title = firstLine.trim();
  if (title.length > MAX_TITLE_LENGTH) return { title: clippedTitle(title), body: whole };
  const body = rest.join("\n").trim();
  return body ? { title, body } : { title };
}

type Settled = { data?: unknown; error?: unknown; response: Response };

function messageOf(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") return body.error;
  return fallback;
}

type Send = (signal: AbortSignal) => Promise<Settled>;

class SendTimedOut extends Error {
  constructor() {
    super(`No answer after ${SEND_TIMEOUT_MS / 1000} seconds`);
  }
}

async function withinSendTimeout(request: Send): Promise<Settled> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const cause = new SendTimedOut();
      controller.abort(cause);
      reject(cause);
    }, SEND_TIMEOUT_MS);
  });
  try {
    return await Promise.race([request(controller.signal), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}

async function settle<Op extends OperationId>(operationId: Op, request: Send): Promise<GitbackResult<Op>> {
  let settled: Settled;
  try {
    settled = await withinSendTimeout(request);
  } catch (cause) {
    return { ok: false, error: { kind: "network", status: null, message: String(cause) } };
  }
  const { response } = settled;
  if (response.ok) return { ok: true, data: settled.data as SuccessData<Op> };
  const message = messageOf(settled.error, response.statusText);
  const kinds: Partial<Record<number, string>> = ERROR_KIND_BY_STATUS[operationId];
  const kind = kinds[response.status] as ErrorKind<Op> | undefined;
  if (!kind) return { ok: false, error: { kind: "server", status: response.status, message } };
  return { ok: false, error: { kind, status: response.status, message } };
}

type Identity = { installId: string; userId?: string };

async function settleIdentified<Op extends OperationId>(
  operationId: Op,
  identity: () => Promise<Identity>,
  request: (identity: Identity, signal: AbortSignal) => Promise<Settled>,
): Promise<GitbackResult<Op>> {
  let who: Identity;
  try {
    who = await identity();
  } catch (cause) {
    return { ok: false, error: { kind: "storage", status: null, message: String(cause) } };
  }
  return settle(operationId, (signal) => request(who, signal));
}

function serverUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return trimmed.endsWith(API_PREFIX) ? trimmed.slice(0, -API_PREFIX.length) : trimmed;
}

function formOf(body: Record<string, string | Blob | undefined>): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(body)) {
    if (value !== undefined) form.append(name, value);
  }
  return form;
}

export function createGitbackClient({ key, baseUrl = DEFAULT_BASE_URL, storage, fetch = globalThis.fetch }: GitbackClientOptions) {
  const api = createClient<paths>({
    baseUrl: serverUrl(baseUrl),
    fetch,
    headers: { Authorization: `Bearer ${key}` },
  });

  let installIdPromise: Promise<string> | undefined;
  const loadInstallId = async () => {
    const stored = await storage.get(INSTALL_ID_STORAGE_KEY);
    if (stored) return stored;
    const created = globalThis.crypto.randomUUID();
    await storage.set(INSTALL_ID_STORAGE_KEY, created);
    return created;
  };
  const installId = () => {
    installIdPromise ??= loadInstallId().catch((cause: unknown) => {
      installIdPromise = undefined;
      throw cause;
    });
    return installIdPromise;
  };

  const identity = async (): Promise<Identity> => {
    const [id, userId] = await Promise.all([installId(), storage.get(USER_ID_STORAGE_KEY)]);
    return userId ? { installId: id, userId } : { installId: id };
  };

  const operations = {
    badge: () => settle("badge", (signal) => api.GET("/api/v1/badge", { signal })),
    bugs: ({ screenshot, ...fields }: BugInput) =>
      settleIdentified("bugs", identity, (who, signal) => {
        const body = { ...fields, ...who, ...(screenshot ? { screenshot } : {}) };
        return api.POST("/api/v1/bugs", { body: body as Schemas["BugRequest"], bodySerializer: () => formOf(body), signal });
      }),
    "feedback-matches": ({ q }: MatchesInput) =>
      settle("feedback-matches", (signal) => api.GET("/api/v1/feedback/matches", { params: { query: { q } }, signal })),
    feedback: ({ screenshot, ...fields }: FeedbackInput) =>
      settleIdentified("feedback", identity, (who, signal) => {
        const body = { ...fields, ...who };
        if (!screenshot) return api.POST("/api/v1/feedback", { body, signal });
        return api.POST("/api/v1/feedback", { body, bodySerializer: () => formOf({ ...body, screenshot }), signal });
      }),
    "feedback-email-post": ({ postId, email }: PostEmailInput) =>
      settleIdentified("feedback-email-post", identity, ({ installId }, signal) =>
        api.POST("/api/v1/feedback/email", { body: { postId, email, installId }, signal }),
      ),
    "feedback-email-delete": ({ postId }: Pick<PostEmailInput, "postId">) =>
      settleIdentified("feedback-email-delete", identity, ({ installId }, signal) =>
        api.DELETE("/api/v1/feedback/email", { body: { postId, installId }, signal }),
      ),
    roadmap: () => settle("roadmap", (signal) => api.GET("/api/v1/roadmap", { signal })),
    support: ({ message, email }: SupportInput) =>
      settleIdentified("support", identity, (who, signal) => api.POST("/api/v1/support", { body: { message, email, ...who }, signal })),
    "votes-post": ({ subjectId }: VoteInput) =>
      settleIdentified("votes-post", identity, (who, signal) => api.POST("/api/v1/votes", { body: { subjectId, ...who }, signal })),
    "votes-delete": ({ subjectId }: VoteInput) =>
      settleIdentified("votes-delete", identity, (who, signal) => api.DELETE("/api/v1/votes", { body: { subjectId, ...who }, signal })),
  } satisfies { [Op in OperationId]: (input: never) => Promise<GitbackResult<Op>> };

  return {
    ...operations,
    installId,
    identify: (userId: string) => storage.set(USER_ID_STORAGE_KEY, userId),
    signOut: () => storage.set(USER_ID_STORAGE_KEY, NO_USER),
  };
}

export type GitbackClient = ReturnType<typeof createGitbackClient>;
