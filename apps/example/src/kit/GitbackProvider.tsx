import { createGitbackClient, type GitbackClient } from "@gitback/core";
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { GITBACK_ACTIONS, type GitbackAction } from "./actions";
import { ThemeProvider, useResolvedTheme, type GitbackTheme } from "./Look/theme";
import { BugModal } from "./Modals/BugModal";
import { FeedbackModal } from "./Modals/FeedbackModal";
import { RequestModal } from "./Modals/RequestModal";
import { SupportModal } from "./Modals/SupportModal";
import { captureScreenshot, type Screenshot } from "./screenshot";
import { secureStoreStorage } from "./storage";

export type GitbackApi = {
  actions: readonly GitbackAction[];
  openFeedback: () => void;
  openBugReport: () => Promise<void>;
  openFeatureRequest: () => void;
  openSupport: () => void;
  identify: (userId: string) => Promise<void>;
};

export type GitbackProviderProps = {
  publishableKey: string;
  baseUrl?: string;
  theme?: GitbackTheme;
  actions?: readonly GitbackAction[];
  children: ReactNode;
};

type OpenModal = { kind: "feedback" | "request" | "support" } | { kind: "bug"; screenshot: Screenshot | null } | null;

const GitbackContext = createContext<GitbackApi | null>(null);

export function GitbackProvider({ publishableKey, baseUrl, theme, actions = GITBACK_ACTIONS, children }: GitbackProviderProps) {
  const client: GitbackClient = useMemo(
    () => createGitbackClient({ key: publishableKey, baseUrl, storage: secureStoreStorage }),
    [publishableKey, baseUrl],
  );
  const resolved = useResolvedTheme(theme);
  const [modal, setModal] = useState<OpenModal>(null);
  const openModal = useRef<OpenModal>(null);

  const shownActions = GITBACK_ACTIONS.filter((action) => actions.includes(action)).join();

  const api = useMemo<GitbackApi>(() => {
    const shown = GITBACK_ACTIONS.filter((action) => shownActions.split(",").includes(action));
    const canOpen = (action: GitbackAction) => !openModal.current && shown.includes(action);
    const open = (next: NonNullable<OpenModal>) => {
      if (!canOpen(next.kind)) return;
      openModal.current = next;
      setModal(next);
    };
    return {
      actions: shown,
      openFeedback: () => open({ kind: "feedback" }),
      openBugReport: async () => {
        if (!canOpen("bug")) return;
        const screenshot = await captureScreenshot();
        open({ kind: "bug", screenshot });
      },
      openFeatureRequest: () => open({ kind: "request" }),
      openSupport: () => open({ kind: "support" }),
      identify: (userId) => client.identify(userId),
    };
  }, [client, shownActions]);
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
        {modal?.kind === "request" ? <RequestModal client={client} onClose={close} /> : null}
        {modal?.kind === "support" ? <SupportModal client={client} onClose={close} /> : null}
      </ThemeProvider>
    </GitbackContext.Provider>
  );
}

export function useGitback(): GitbackApi {
  const api = useContext(GitbackContext);
  if (!api) throw new Error("useGitback needs a GitbackProvider above it");
  return api;
}
