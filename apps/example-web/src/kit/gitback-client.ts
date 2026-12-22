import { MAX_QUERY_LENGTH, titleAndBody, type GitbackClient } from "@gitback/core";
import type { GitbackKitClient, KitPost } from "./client.ts";

const UNKNOWN_DEVICE = "unknown";

export function createGitbackKitClient(gitback: GitbackClient): GitbackKitClient {
  const sendPost = ({ type, text, email, image, appVersion = UNKNOWN_DEVICE, os = UNKNOWN_DEVICE }: KitPost) => {
    const extras = { ...(email ? { email } : {}), ...(image ? { screenshot: image } : {}) };
    if (type === "bug") return gitback.bugs({ text, appVersion, os, ...extras });
    return gitback.feedback({ kind: type, ...titleAndBody(text), ...extras });
  };

  return {
    findMatches: async (text) => {
      const result = await gitback["feedback-matches"]({ q: text.trim().slice(0, MAX_QUERY_LENGTH) });
      if (!result.ok) throw new Error(result.error.message);
      return result.data.matches.map(({ id, title, votes }) => ({ id, title, votes: votes.web + votes.app }));
    },
    vote: async (matchId) => {
      const result = await gitback["votes-post"]({ subjectId: matchId });
      if (!result.ok) throw new Error(result.error.message);
    },
    removeVote: async (matchId) => {
      const result = await gitback["votes-delete"]({ subjectId: matchId });
      if (!result.ok) throw new Error(result.error.message);
    },
    post: async (post) => {
      const result = await sendPost(post);
      if (!result.ok) return { kind: "failed", reason: result.error.kind };
      if (result.data.status === "written") return { kind: "written", url: result.data.link };
      return { kind: result.data.status };
    },
    sendToSupport: async (message) => {
      const result = await gitback.support(message);
      return result.ok ? { kind: "sent" } : { kind: "failed", reason: result.error.kind };
    },
  };
}
