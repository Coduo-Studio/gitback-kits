import { cutWithoutSplittingEmoji, matchQuery, MAX_APP_VERSION_LENGTH, MAX_OS_LENGTH, type FeedbackMatch, type GitbackClient } from "@gitback/core";
import type { GitbackKitClient, KitPost } from "./client";

const UNKNOWN_DEVICE = "unknown";
const BLANK_LINE = "\n\n";

const totalVotes = ({ web, app }: FeedbackMatch["votes"]) => web + app;

export function createGitbackKitClient(gitback: GitbackClient): GitbackKitClient {
  const sendPost = ({ type, title, details, image, appVersion = UNKNOWN_DEVICE, os = UNKNOWN_DEVICE }: KitPost) => {
    const screenshot = image ? { screenshot: image } : {};
    if (type === "bug")
      return gitback.bugs({
        text: details ? `${title}${BLANK_LINE}${details}` : title,
        appVersion: cutWithoutSplittingEmoji(appVersion, MAX_APP_VERSION_LENGTH),
        os: cutWithoutSplittingEmoji(os, MAX_OS_LENGTH),
        ...screenshot,
      });
    return gitback.feedback({ kind: type, title, ...(details ? { body: details } : {}), ...screenshot });
  };

  return {
    findMatches: async (title) => {
      const result = await gitback["feedback-matches"]({ q: matchQuery(title) });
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
      const { id, status, link } = result.data;
      if (status === "written") return { kind: status, id, url: link };
      return status === "held" ? { kind: status, id } : { kind: status };
    },
    saveEmail: async (postEmail) => {
      const result = await gitback["feedback-email-post"](postEmail);
      return result.ok ? { kind: "saved" } : { kind: "failed", reason: result.error.kind };
    },
    stopEmails: async (postId) => {
      const result = await gitback["feedback-email-delete"]({ postId });
      return result.ok ? { kind: "stopped" } : { kind: "failed", reason: result.error.kind };
    },
    sendToSupport: async (message) => {
      const result = await gitback.support(message);
      return result.ok ? { kind: "sent" } : { kind: "failed", reason: result.error.kind };
    },
  };
}
