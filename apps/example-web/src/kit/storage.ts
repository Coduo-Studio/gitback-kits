import type { GitbackStorage } from "@gitback/core";

export const localStorageGitbackStorage: GitbackStorage = {
  get: async (key) => window.localStorage.getItem(key),
  set: async (key, value) => window.localStorage.setItem(key, value),
};

export const REPLY_EMAIL_STORAGE_KEY = "gitback.replyEmail";
export const EMAIL_NOT_REMEMBERED_WARNING = "The browser refused localStorage, so the reply email is not remembered.";

export function rememberedEmail(fallback = ""): string {
  try {
    return window.localStorage.getItem(REPLY_EMAIL_STORAGE_KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

export function forgetReplyEmail() {
  try {
    window.localStorage.removeItem(REPLY_EMAIL_STORAGE_KEY);
  } catch (refusal) {
    console.warn(EMAIL_NOT_REMEMBERED_WARNING, refusal);
  }
}

export function rememberEmail(email: string) {
  if (email.trim() === "") return;
  try {
    window.localStorage.setItem(REPLY_EMAIL_STORAGE_KEY, email.trim());
  } catch (refusal) {
    console.warn(EMAIL_NOT_REMEMBERED_WARNING, refusal);
  }
}
