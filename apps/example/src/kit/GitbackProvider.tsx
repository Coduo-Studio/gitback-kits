import { createGitbackClient, type GitbackClient } from "@gitback/core";
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { ThemeProvider, useResolvedTheme, type GitbackTheme } from "./Look/theme";
import { BugModal } from "./Modals/BugModal";
import { FeedbackModal } from "./Modals/FeedbackModal";
import { captureScreenshot, type Screenshot } from "./screenshot";
import { secureStoreStorage } from "./storage";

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

type OpenModal = { kind: "feedback" } | { kind: "bug"; screenshot: Screenshot | null } | null;

const GitbackContext = createContext<GitbackApi | null>(null);

export function GitbackProvider({ publishableKey, baseUrl, theme, children }: GitbackProviderProps) {
  const client: GitbackClient = useMemo(
    () => createGitbackClient({ key: publishableKey, baseUrl, storage: secureStoreStorage }),
    [publishableKey, baseUrl],
  );
  const resolved = useResolvedTheme(theme);
  const [modal, setModal] = useState<OpenModal>(null);
  const openModal = useRef<OpenModal>(null);

  const api = useMemo<GitbackApi>(() => {
    const openUnlessOneIsOpen = (next: OpenModal) => {
      if (openModal.current) return;
      openModal.current = next;
      setModal(next);
    };
    return {
      openFeedback: () => openUnlessOneIsOpen({ kind: "feedback" }),
      openBugReport: async () => {
        if (openModal.current) return;
        const screenshot = await captureScreenshot();
        openUnlessOneIsOpen({ kind: "bug", screenshot });
      },
      identify: (userId) => client.identify(userId),
    };
  }, [client]);
  const close = () => {
    openModal.current = null;
    setModal(null);
  };

  return (
    <GitbackContext.Provider value={api}>
      <ThemeProvider value={resolved}>
        {children}
        {modal?.kind === "feedback" ? <FeedbackModal client={client} onClose={close} /> : null}
        {modal?.kind === "bug" ? <BugModal client={client} capturedScreenshot={modal.screenshot} onClose={close} /> : null}
      </ThemeProvider>
    </GitbackContext.Provider>
  );
}

export function useGitback(): GitbackApi {
  const api = useContext(GitbackContext);
  if (!api) throw new Error("useGitback needs a GitbackProvider above it");
  return api;
}
