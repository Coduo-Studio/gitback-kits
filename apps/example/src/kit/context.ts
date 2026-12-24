import type { GitbackClient } from "@gitback/core";
import { createContext, useContext } from "react";
import type { GitbackAction } from "./actions";
import type { Screenshot } from "./screenshot";

export type ShowBugScreen = (screenshot: Screenshot | null) => void;

export type GitbackApi = {
  actions: readonly GitbackAction[];
  openFeedback: () => void;
  openBugReport: () => Promise<void>;
  openBugScreen: (show: ShowBugScreen) => Promise<void>;
  openFeatureRequest: () => void;
  openSupport: () => void;
  identify: (userId: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export const GitbackContext = createContext<{ api: GitbackApi; client: GitbackClient } | null>(null);

function useGitbackContext() {
  const context = useContext(GitbackContext);
  if (!context) throw new Error("useGitback needs a GitbackProvider above it");
  return context;
}

export const useGitback = (): GitbackApi => useGitbackContext().api;
export const useGitbackClient = (): GitbackClient => useGitbackContext().client;
