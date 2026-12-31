import { isEmail, MAX_EMAIL_LENGTH, type GitbackClient } from "@gitback/core";
import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";
import type { GitbackAction } from "../actions";
import { useGitback, useGitbackClient } from "../context";
import { ErrorLine } from "../Look/controls";
import { EmailCard } from "../Look/fields";
import { useKeyboardTop } from "../Look/keyboard";
import { MatchRows } from "../Look/MatchRows";
import { useContentMotion } from "../Look/motion";
import { PostCard, SupportSentCard } from "../Look/ResultCards";
import { useTheme, wellRadius } from "../Look/theme";
import { useMatches } from "../matches";
import { FAILURE_LINES, fitsAction, sendBug, sendFeedback, sendRequest, sendSupport, type Draft, type FailedSend, type SavedPost, type SentSupport } from "../posts";
import { chooseScreenshot, type Screenshot } from "../screenshot";
import { useSending } from "../sending";
import { Composer } from "./Composer";
import { NavigationBar } from "./NavigationBar";
import { TAB_ORDER, TabBar } from "./TabBar";
import { PoweredByGitback } from "../Look/PoweredByGitback";

export const COLUMN_TEST_ID = "gitback-column";

const ABOVE_KEYBOARD = 8;
const ABOVE_BOTTOM_EDGE = 42;
const SHRINKS_BEFORE_THE_COMPOSER = 1000;

type Sent = SavedPost | SentSupport;

const SEND = {
  feedback: sendFeedback,
  bug: sendBug,
  request: sendRequest,
  support: (client, { title }, email) => sendSupport(client, { message: title, email }),
} as const satisfies Record<GitbackAction, (client: GitbackClient, draft: Draft, email: string) => Promise<Sent | FailedSend>>;

export type FeedbackSupportScreenProps = {
  capturedScreenshot?: Screenshot | null;
  onBack?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function FeedbackSupportScreen(props: FeedbackSupportScreenProps) {
  const { actions } = useGitback();
  const tabs = TAB_ORDER.filter((action) => actions.includes(action));
  const [chosen, setChosen] = useState<GitbackAction>(TAB_ORDER[0]);
  const tab = tabs.includes(chosen) ? chosen : tabs[0];
  return tab ? <Page {...props} tabs={tabs} tab={tab} onSelect={setChosen} /> : null;
}

type PageProps = FeedbackSupportScreenProps & { tabs: readonly GitbackAction[]; tab: GitbackAction; onSelect: (tab: GitbackAction) => void };

function Page({ capturedScreenshot = null, onBack, style, tabs, tab, onSelect }: PageProps) {
  const theme = useTheme();
  const client = useGitbackClient();
  const motion = useContentMotion();
  const [draft, setDraft] = useState<Draft>({ title: "", details: "", screenshot: capturedScreenshot });
  const [postsSent, setPostsSent] = useState(0);
  const [email, setEmail] = useState("");
  const { matches, voted, lookUp, stopLookingUp, toggleVote } = useMatches(client, motion.animateNextChange);
  const startNextPost = () => {
    setDraft((current) => (tab === "support" ? { ...current, title: "" } : { title: "", details: "", screenshot: null }));
    lookUp("");
    setPostsSent((count) => count + 1);
  };
  const { sending, failure, sent, submit, showFailure, clearFailure, clearSent } = useSending<Sent>(motion, () => SEND[tab](client, draft, email), startNextPost);

  const edit = (change: Partial<Draft>) => {
    if ("screenshot" in change) motion.animateNextChange();
    clearFailure();
    if (change.title?.trim() || change.details?.trim()) clearSent();
    setDraft((current) => ({ ...current, ...change }));
    if (tab === "request" && change.title !== undefined) lookUp(change.title);
  };

  const select = (next: GitbackAction) => {
    if (next === tab) return;
    motion.animateNextChange();
    clearFailure();
    clearSent();
    onSelect(next);
    lookUp(next === "request" ? draft.title : "");
  };

  const addScreenshot = async () => {
    try {
      const screenshot = await chooseScreenshot();
      if (screenshot) edit({ screenshot });
    } catch {
      showFailure("offline");
    }
  };

  const send = () => {
    stopLookingUp();
    void submit();
  };

  const canSend = draft.title.trim().length > 0 && fitsAction(tab, draft) && (tab !== "support" || isEmail(email.trim()));

  return (
    <View style={[styles.page, { backgroundColor: theme.colors.background }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.inset }]} />
      {onBack ? <NavigationBar onBack={onBack} /> : null}
      <TabBar tabs={tabs} selected={tab} disabled={sending} onSelect={select} />
      <Column animate={!motion.reduceMotion}>
        {sent ? (
          <ScrollView keyboardShouldPersistTaps="always" alwaysBounceVertical={false} style={[styles.result, { borderRadius: wellRadius(theme) }]}>
            {"email" in sent ? (
              <SupportSentCard email={sent.email} mailed={sent.mailed} />
            ) : (
              <PostCard key={sent.id} client={client} post={sent} animateNextChange={motion.animateNextChange} errorStyle={styles.replyError} />
            )}
          </ScrollView>
        ) : null}
        <MatchRows onPage matches={matches} voted={voted} disabled={sending} onToggleVote={(match) => void toggleVote(match)} />
        {matches === "none" ? <PoweredByGitback /> : null}
        {tab === "support" && !sent ? (
          <EmailCard
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              clearFailure();
            }}
            placeholder="Your email"
            maxLength={MAX_EMAIL_LENGTH}
            editable={!sending}
          />
        ) : null}
        {failure ? <ErrorLine style={styles.error}>{FAILURE_LINES[failure]}</ErrorLine> : null}
        <Composer tab={tab} draft={draft} postsSent={postsSent} sending={sending} canSend={canSend} onEdit={edit} onAddScreenshot={() => void addScreenshot()} onSend={send} />
      </Column>
    </View>
  );
}

function Column({ animate, children }: { animate: boolean; children: ReactNode }) {
  const { height: windowHeight } = useWindowDimensions();
  const [bottomEdge, setBottomEdge] = useState(windowHeight);
  const column = useRef<ComponentRef<typeof View>>(null);
  const keyboardTop = useKeyboardTop(animate);
  const measure = () => column.current?.measureInWindow((_x, y, _width, height) => setBottomEdge(y + height));
  return (
    <View
      ref={column}
      testID={COLUMN_TEST_ID}
      onLayout={measure}
      style={[styles.column, { paddingBottom: keyboardTop === null ? ABOVE_BOTTOM_EDGE : Math.max(0, bottomEdge - keyboardTop) + ABOVE_KEYBOARD }]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  column: { flex: 1, justifyContent: "flex-end", gap: 8, paddingTop: 8, paddingHorizontal: 16 },
  result: { flexGrow: 0, flexShrink: SHRINKS_BEFORE_THE_COMPOSER },
  error: { marginTop: 0, marginHorizontal: 16, marginBottom: 4 },
  replyError: { marginTop: 8, marginHorizontal: 16, marginBottom: 4 },
});
