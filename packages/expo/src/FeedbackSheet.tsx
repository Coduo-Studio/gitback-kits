import type { FeedbackMatch as Match, GitbackClient } from "@gitback/core";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BoardLink } from "./BoardLink";
import { failureOf, failureOfStatus, type FailureKind } from "./failures";
import type { ResolvedTheme } from "./theme";
import { Action, Dialog, FailedStep, FailureLine, Field, Footer, HeldStep, Well } from "./ui";

export const FEEDBACK_TITLE = "What would make this better?";
export const ASKED_ALREADY_TITLE = "Someone asked this already";
export const POSTED_TITLE = "Posted";
export const MAX_QUERY_LENGTH = 500;
export const MAX_TITLE_LENGTH = 200;
export const FEEDBACK_BODY_MAX_LENGTH = 5000;
const MATCH_LIST_MAX_HEIGHT = 280;

type Step =
  | { kind: "write" }
  | { kind: "asked"; matches: Match[] }
  | { kind: "failed"; failure: FailureKind; retry: "send" | "post" }
  | { kind: "posted"; title: string; link?: string }
  | { kind: "held" };

const ELLIPSIS = "…";
const TRAILING_HIGH_SURROGATE = /[\uD800-\uDBFF]$/;

function clippedTitle(line: string) {
  const room = line.slice(0, MAX_TITLE_LENGTH - ELLIPSIS.length).replace(TRAILING_HIGH_SURROGATE, "");
  const lastSpace = room.lastIndexOf(" ");
  return `${(lastSpace > 0 ? room.slice(0, lastSpace) : room).trimEnd()}${ELLIPSIS}`;
}

function titleAndBody(text: string) {
  const whole = text.trim();
  const [firstLine = "", ...rest] = whole.split("\n");
  const title = firstLine.trim();
  if (title.length > MAX_TITLE_LENGTH) return { title: clippedTitle(title), body: whole };
  const body = rest.join("\n").trim();
  return body ? { title, body } : { title };
}

const totalVotes = (match: Match) => match.votes.web + match.votes.app;

export function FeedbackSheet({ client, theme, onClose }: { client: GitbackClient; theme: ResolvedTheme; onClose: () => void }) {
  const [text, setText] = useState("");
  const [step, setStep] = useState<Step>({ kind: "write" });
  const [voted, setVoted] = useState<ReadonlySet<string>>(new Set());
  const [voteFailure, setVoteFailure] = useState<FailureKind | null>(null);
  const [postsOnly, setPostsOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [voting, setVoting] = useState(false);

  const post = async () => {
    setBusy(true);
    const input = titleAndBody(text);
    const result = await client.feedback(input);
    setBusy(false);
    if (!result.ok) {
      setStep({ kind: "failed", failure: failureOf(result.error), retry: "post" });
      return;
    }
    const statusFailure = failureOfStatus(result.data.status);
    if (statusFailure === "held-for-review") setStep({ kind: "held" });
    else if (statusFailure) setStep({ kind: "failed", failure: statusFailure, retry: "post" });
    else setStep({ kind: "posted", title: input.title, link: result.data.link });
  };

  const send = async () => {
    if (postsOnly) return post();
    setBusy(true);
    const result = await client["feedback-matches"]({ q: text.trim().slice(0, MAX_QUERY_LENGTH) });
    if (!result.ok && result.error.kind === "unpublished") {
      setPostsOnly(true);
      return post();
    }
    if (!result.ok) {
      setBusy(false);
      setStep({ kind: "failed", failure: failureOf(result.error), retry: "send" });
      return;
    }
    if (result.data.matches.length === 0) return post();
    setBusy(false);
    setVoteFailure(null);
    setStep({ kind: "asked", matches: result.data.matches });
  };

  const toggleVote = async (match: Match) => {
    if (voting) return;
    setVoting(true);
    setVoteFailure(null);
    const vote = voted.has(match.id) ? client["votes-delete"] : client["votes-post"];
    const result = await vote({ subjectId: match.id });
    setVoting(false);
    if (!result.ok && result.error.kind === "unpublished") {
      setPostsOnly(true);
      setStep({ kind: "write" });
      return;
    }
    if (!result.ok) {
      setVoteFailure(failureOf(result.error));
      return;
    }
    const { subjectId, votes, voted: isVoted } = result.data;
    setStep((current) =>
      current.kind === "asked" ? { ...current, matches: current.matches.map((item) => (item.id === subjectId ? { ...item, votes } : item)) } : current,
    );
    setVoted((current) => {
      const next = new Set(current);
      if (isVoted) next.add(subjectId);
      else next.delete(subjectId);
      return next;
    });
  };

  const backToText = () => setStep({ kind: "write" });

  return (
    <Dialog theme={theme} onClose={onClose}>
      {step.kind === "write" ? (
        <>
          <Well theme={theme} title={FEEDBACK_TITLE} onClose={onClose}>
            <Field theme={theme} label="Your feedback" value={text} onChangeText={setText} maxLength={FEEDBACK_BODY_MAX_LENGTH} />
          </Well>
          <Footer>
            <Action theme={theme} tone="cancel" label="Cancel" onPress={onClose} />
            <Action theme={theme} tone="submit" label="Send" disabled={busy || text.trim().length === 0} onPress={() => void send()} />
          </Footer>
        </>
      ) : null}
      {step.kind === "asked" ? (
        <>
          <Well theme={theme} title={ASKED_ALREADY_TITLE} onClose={onClose}>
            <ScrollView style={{ maxHeight: MATCH_LIST_MAX_HEIGHT }} contentContainerStyle={styles.list}>
              {step.matches.map((match) => (
                <MatchRow key={match.id} theme={theme} match={match} isVoted={voted.has(match.id)} disabled={voting} onVote={() => void toggleVote(match)} />
              ))}
            </ScrollView>
            <FailureLine theme={theme} failure={voteFailure} />
          </Well>
          <Footer>
            <Action theme={theme} tone="cancel" label="Back" disabled={voting} onPress={backToText} />
            {voted.size > 0 ? (
              <Action theme={theme} tone="submit" label="Done" disabled={voting} onPress={onClose} />
            ) : (
              <Action theme={theme} tone="submit" label="Post mine anyway" disabled={busy || voting} onPress={() => void post()} />
            )}
          </Footer>
        </>
      ) : null}
      {step.kind === "failed" ? (
        <FailedStep
          theme={theme}
          failure={step.failure}
          busy={busy}
          onClose={onClose}
          onBack={backToText}
          onRetry={() => void (step.retry === "post" ? post() : send())}
        />
      ) : null}
      {step.kind === "posted" ? (
        <>
          <Well theme={theme} title={POSTED_TITLE}>
            <Text style={[styles.postedTitle, { color: theme.colors.text, fontFamily: theme.fontFamily }]}>{step.title}</Text>
            <BoardLink theme={theme} link={step.link} />
          </Well>
          <Footer>
            <Action theme={theme} tone="submit" label="Done" onPress={onClose} />
          </Footer>
        </>
      ) : null}
      {step.kind === "held" ? <HeldStep theme={theme} onClose={onClose} /> : null}
    </Dialog>
  );
}

function MatchRow({
  theme,
  match,
  isVoted,
  disabled,
  onVote,
}: {
  theme: ResolvedTheme;
  match: Match;
  isVoted: boolean;
  disabled: boolean;
  onVote: () => void;
}) {
  const { colors, fontFamily, radius } = theme;
  return (
    <View style={styles.row}>
      <Text style={[styles.matchTitle, { color: colors.text, fontFamily }]}>{match.title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${isVoted ? "Take back Vote on" : "Vote on"} ${match.title}`}
        accessibilityState={{ selected: isVoted, disabled }}
        disabled={disabled}
        onPress={onVote}
        hitSlop={8}
        style={[styles.vote, { borderColor: colors.accent, borderRadius: radius, backgroundColor: isVoted ? colors.accent : "transparent" }]}
      >
        <Text style={[styles.voteLabel, { color: isVoted ? colors.background : colors.accent, fontFamily }]}>
          {`${isVoted ? "Voted" : "Vote"} ${totalVotes(match)}`}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  matchTitle: { flex: 1, fontSize: 17, lineHeight: 22 },
  vote: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, minWidth: 76, alignItems: "center" },
  voteLabel: { fontSize: 15, fontWeight: "600" },
  postedTitle: { fontSize: 17, lineHeight: 24, fontWeight: "500" },
});
