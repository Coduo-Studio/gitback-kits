import createClient from "openapi-fetch";
import type { components, operations, paths } from "./generated/v1.ts";

export type { components, operations, paths };

export const DEFAULT_BASE_URL = "https://gitback.us/api/v1";
export const INSTALL_ID_STORAGE_KEY = "gitback.installId";
export const USER_ID_STORAGE_KEY = "gitback.userId";
const API_PREFIX = "/api/v1";

export type GitbackStorage = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
};

export type GitbackClientOptions = {
  key: string;
  baseUrl?: string;
  storage: GitbackStorage;
};

export type OperationId = keyof operations;
type Responses<Op extends OperationId> = operations[Op]["responses"];
type SuccessStatus = 200 | 201;
type ErrorStatus<Op extends OperationId> = Exclude<keyof Responses<Op>, SuccessStatus>;
type AnyErrorStatus = { [Op in OperationId]: ErrorStatus<Op> }[OperationId];

const ERROR_KIND_BY_STATUS = {
  400: "invalid",
  401: "unauthorized",
  403: "unpublished",
  404: "not-found",
  413: "too-large",
  415: "unsupported-type",
  429: "capped",
} as const satisfies Record<AnyErrorStatus, string>;

export const DOCUMENTED_ERROR_STATUSES = {
  bugs: { 400: true, 401: true, 413: true, 415: true, 429: true },
  "feedback-matches": { 400: true, 401: true, 403: true, 404: true },
  feedback: { 400: true, 401: true, 429: true },
  roadmap: { 401: true, 403: true, 404: true },
  "votes-post": { 400: true, 401: true, 403: true, 404: true, 429: true },
  "votes-delete": { 400: true, 401: true, 403: true, 404: true, 429: true },
} as const satisfies { [Op in OperationId]: Record<ErrorStatus<Op>, true> };

type KindByStatus = typeof ERROR_KIND_BY_STATUS;
export type ErrorKind<Op extends OperationId> = KindByStatus[Extract<ErrorStatus<Op>, keyof KindByStatus>];

export type GitbackError<Op extends OperationId> =
  | { kind: ErrorKind<Op>; status: number; message: string }
  | { kind: "network"; status: number | null; message: string };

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
export type FeedbackInput = Pick<Schemas["FeedbackRequest"], "title" | "body">;
export type MatchesInput = { q: string };
export type VoteInput = Pick<Schemas["VoteRequest"], "subjectId">;
export type BugInput = Pick<Schemas["BugRequest"], "text" | "appVersion" | "os"> & { screenshot?: Blob };

type Settled = { data?: unknown; error?: unknown; response: Response };

function messageOf(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") return body.error;
  return fallback;
}

async function settle<Op extends OperationId>(operationId: Op, request: () => Promise<Settled>): Promise<GitbackResult<Op>> {
  let settled: Settled;
  try {
    settled = await request();
  } catch (cause) {
    return { ok: false, error: { kind: "network", status: null, message: String(cause) } };
  }
  const { response } = settled;
  if (response.ok) return { ok: true, data: settled.data as SuccessData<Op> };
  const message = messageOf(settled.error, response.statusText);
  const documented: Partial<Record<number, true>> = DOCUMENTED_ERROR_STATUSES[operationId];
  if (!documented[response.status]) return { ok: false, error: { kind: "network", status: response.status, message } };
  const kind = ERROR_KIND_BY_STATUS[response.status as keyof KindByStatus] as ErrorKind<Op>;
  return { ok: false, error: { kind, status: response.status, message } };
}

function serverUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return trimmed.endsWith(API_PREFIX) ? trimmed.slice(0, -API_PREFIX.length) : trimmed;
}

function bugForm(body: Schemas["BugRequest"] & { screenshot?: Blob }): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(body)) {
    if (value !== undefined) form.append(name, value as string | Blob);
  }
  return form;
}

export function createGitbackClient({ key, baseUrl = DEFAULT_BASE_URL, storage }: GitbackClientOptions) {
  const api = createClient<paths>({
    baseUrl: serverUrl(baseUrl),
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

  const operations = {
    bugs: async ({ screenshot, ...fields }: BugInput) => {
      const body = { ...fields, installId: await installId(), ...(screenshot ? { screenshot } : {}) };
      return settle("bugs", () =>
        api.POST("/api/v1/bugs", { body: body as Schemas["BugRequest"], bodySerializer: () => bugForm(body) }),
      );
    },
    "feedback-matches": ({ q }: MatchesInput) =>
      settle("feedback-matches", () => api.GET("/api/v1/feedback/matches", { params: { query: { q } } })),
    feedback: async (input: FeedbackInput) => {
      const body = { ...input, installId: await installId() };
      return settle("feedback", () => api.POST("/api/v1/feedback", { body }));
    },
    roadmap: () => settle("roadmap", () => api.GET("/api/v1/roadmap")),
    "votes-post": async ({ subjectId }: VoteInput) => {
      const body = { subjectId, installId: await installId() };
      return settle("votes-post", () => api.POST("/api/v1/votes", { body }));
    },
    "votes-delete": async ({ subjectId }: VoteInput) => {
      const body = { subjectId, installId: await installId() };
      return settle("votes-delete", () => api.DELETE("/api/v1/votes", { body }));
    },
  } satisfies { [Op in OperationId]: (input: never) => Promise<GitbackResult<Op>> };

  return {
    ...operations,
    installId,
    identify: (userId: string) => storage.set(USER_ID_STORAGE_KEY, userId),
  };
}

export type GitbackClient = ReturnType<typeof createGitbackClient>;
