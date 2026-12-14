import { createGitbackClient, type GitbackClient } from "@gitback/core";
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { BugReportSheet } from "./BugReportSheet";
import { FeedbackSheet } from "./FeedbackSheet";
import { captureScreenshot } from "./screenshot";
import { secureStoreStorage } from "./storage";
import { useResolvedTheme, type GitbackTheme, type ResolvedTheme } from "./theme";

export type GitbackApi = {
  openFeedback: () => void;
  openBugReport: () => Promise<void>;
  identify: (userId: string) => Promise<void>;
};

export type GitbackProviderProps = {
  publishableKey: string;
  baseUrl?: string;
  theme?: GitbackTheme;
  children: ReactNode;
};

type OpenSheet = { kind: "feedback" } | { kind: "bug"; screenshotUri: string | null } | null;

const GitbackContext = createContext<GitbackApi | null>(null);
const ThemeContext = createContext<ResolvedTheme | null>(null);

export function GitbackProvider({ publishableKey, baseUrl, theme, children }: GitbackProviderProps) {
  const client: GitbackClient = useMemo(
    () => createGitbackClient({ key: publishableKey, baseUrl, storage: secureStoreStorage }),
    [publishableKey, baseUrl],
  );
  const resolved = useResolvedTheme(theme);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const openSheet = useRef<OpenSheet>(null);
  const show = (next: OpenSheet) => {
    openSheet.current = next;
    setSheet(next);
  };

  const api = useMemo<GitbackApi>(
    () => ({
      openFeedback: () => show({ kind: "feedback" }),
      openBugReport: async () => {
        if (openSheet.current) return;
        const screenshotUri = await captureScreenshot();
        show({ kind: "bug", screenshotUri });
      },
      identify: (userId) => client.identify(userId),
    }),
    [client],
  );
  const close = () => show(null);

  return (
    <GitbackContext.Provider value={api}>
      <ThemeContext.Provider value={resolved}>{children}</ThemeContext.Provider>
      {sheet?.kind === "feedback" ? <FeedbackSheet client={client} theme={resolved} onClose={close} /> : null}
      {sheet?.kind === "bug" ? <BugReportSheet client={client} theme={resolved} screenshotUri={sheet.screenshotUri} onClose={close} /> : null}
    </GitbackContext.Provider>
  );
}

export function useGitback(): GitbackApi {
  const api = useContext(GitbackContext);
  if (!api) throw new Error("useGitback needs a GitbackProvider above it");
  return api;
}

export function useGitbackTheme(): ResolvedTheme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useGitbackTheme needs a GitbackProvider above it");
  return theme;
}
