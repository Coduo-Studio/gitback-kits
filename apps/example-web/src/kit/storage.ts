import type { GitbackStorage } from "@gitback/core";

const keptForThisPage = new Map<string, string>();

export const localStorageGitbackStorage: GitbackStorage = {
  get: async (key) => {
    const kept = keptForThisPage.get(key);
    if (kept !== undefined) return kept;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: async (key, value) => {
    try {
      window.localStorage.setItem(key, value);
      keptForThisPage.delete(key);
    } catch {
      keptForThisPage.set(key, value);
    }
  },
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
