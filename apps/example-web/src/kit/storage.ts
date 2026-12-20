import type { GitbackStorage } from "@gitback/core";

export const localStorageGitbackStorage: GitbackStorage = {
  get: async (key) => window.localStorage.getItem(key),
  set: async (key, value) => window.localStorage.setItem(key, value),
};

export const REPLY_EMAIL_STORAGE_KEY = "gitback.replyEmail";

export function rememberedEmail(fallback = ""): string {
  return window.localStorage.getItem(REPLY_EMAIL_STORAGE_KEY) ?? fallback;
}

export function rememberEmail(email: string) {
  if (email.trim() !== "") window.localStorage.setItem(REPLY_EMAIL_STORAGE_KEY, email.trim());
}
