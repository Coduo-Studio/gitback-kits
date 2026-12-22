import { cutWithoutSplittingEmoji, matchQuery, MAX_APP_VERSION_LENGTH, MAX_OS_LENGTH, titleAndBody, type FeedbackMatch, type GitbackClient } from "@gitback/core";
import type { GitbackKitClient, KitPost } from "./client";

const UNKNOWN_DEVICE = "unknown";

const totalVotes = ({ web, app }: FeedbackMatch["votes"]) => web + app;

export function createGitbackKitClient(gitback: GitbackClient): GitbackKitClient {
  const sendPost = ({ type, text, email, image, appVersion = UNKNOWN_DEVICE, os = UNKNOWN_DEVICE }: KitPost) => {
    const extras = { ...(email ? { email } : {}), ...(image ? { screenshot: image } : {}) };
    if (type === "bug")
      return gitback.bugs({
        text,
        appVersion: cutWithoutSplittingEmoji(appVersion, MAX_APP_VERSION_LENGTH),
        os: cutWithoutSplittingEmoji(os, MAX_OS_LENGTH),
        ...extras,
      });
    return gitback.feedback({ kind: type, ...titleAndBody(text), ...extras });
  };

  return {
    findMatches: async (text) => {
      const result = await gitback["feedback-matches"]({ q: matchQuery(text) });
      if (!result.ok) throw new Error(result.error.message);
      return result.data.matches.map(({ id, title, votes }) => ({ id, title, votes: totalVotes(votes) }));
    },
    vote: async (matchId) => {
      const result = await gitback["votes-post"]({ subjectId: matchId });
      if (!result.ok) throw new Error(result.error.message);
      return totalVotes(result.data.votes);
    },
    removeVote: async (matchId) => {
      const result = await gitback["votes-delete"]({ subjectId: matchId });
      if (!result.ok) throw new Error(result.error.message);
      return totalVotes(result.data.votes);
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
