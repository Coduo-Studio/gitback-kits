import type { FeedbackMatch as Match, GitbackClient } from "@gitback/core";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BoardLink } from "./BoardLink";
import { failureOf, failureOfStatus, type FailureKind } from "./failures";
import type { ResolvedTheme } from "./theme";
import { FailureLine, Field, PrimaryButton, SectionLabel, Sheet } from "./ui";

export const SEARCH_PAUSE_MS = 400;
export const MIN_SEARCH_LENGTH = 3;

function titleAndBody(text: string) {
  const [title = "", ...rest] = text.trim().split("\n");
  const body = rest.join("\n").trim();
  return body ? { title: title.trim(), body } : { title: title.trim() };
}

const totalVotes = (match: Match) => match.votes.web + match.votes.app;

export function FeedbackSheet({ client, theme, onClose }: { client: GitbackClient; theme: ResolvedTheme; onClose: () => void }) {
  const [text, setText] = useState("");
  const [matches, setMatches] = useState<Match[]>([]);
  const [voted, setVoted] = useState<ReadonlySet<string>>(new Set());
  const [postsOnly, setPostsOnly] = useState(false);
  const [failure, setFailure] = useState<FailureKind | null>(null);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState<{ title: string; link?: string } | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latestQuery = useRef("");

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const search = async (q: string) => {
    const result = await client["feedback-matches"]({ q });
    if (latestQuery.current !== q) return;
    if (result.ok) {
      setMatches(result.data.matches);
      return;
    }
    if (result.error.kind === "unpublished") {
      enterPostsOnly();
      return;
    }
    setFailure(failureOf(result.error));
  };

  const enterPostsOnly = () => {
    setPostsOnly(true);
    setMatches([]);
  };

  const changeText = (next: string) => {
    setText(next);
    setFailure(null);
    clearTimeout(searchTimer.current);
    const q = next.trim();
    latestQuery.current = q;
    if (postsOnly || q.length < MIN_SEARCH_LENGTH) {
      setMatches([]);
      return;
    }
    searchTimer.current = setTimeout(() => void search(q), SEARCH_PAUSE_MS);
  };

  const toggleVote = async (match: Match) => {
    setFailure(null);
    const vote = voted.has(match.id) ? client["votes-delete"] : client["votes-post"];
    const result = await vote({ subjectId: match.id });
    if (!result.ok && result.error.kind === "unpublished") {
      enterPostsOnly();
      return;
    }
    if (!result.ok) {
      setFailure(failureOf(result.error));
      return;
    }
    const { subjectId, votes, voted: isVoted } = result.data;
    setMatches((current) => current.map((item) => (item.id === subjectId ? { ...item, votes } : item)));
    setVoted((current) => {
      const next = new Set(current);
      if (isVoted) next.add(subjectId);
      else next.delete(subjectId);
      return next;
    });
  };

  const post = async () => {
    setFailure(null);
    setPosting(true);
    const input = titleAndBody(text);
    const result = await client.feedback(input);
    setPosting(false);
    if (!result.ok) {
      setFailure(failureOf(result.error));
      return;
    }
    const held = failureOfStatus(result.data.status);
    if (held) {
      setFailure(held);
      return;
    }
    setPosted({ title: input.title, link: result.data.link });
  };

  const { colors, fontFamily, radius } = theme;
  const label = { color: colors.text, fontFamily };

  if (posted) {
    return (
      <Sheet title="Feedback" theme={theme} onClose={onClose}>
        <SectionLabel theme={theme}>Posted</SectionLabel>
        <View style={[styles.row, { borderColor: colors.muted, borderRadius: radius }]}>
          <Text style={[styles.matchTitle, label]}>{posted.title}</Text>
        </View>
        <Text style={{ color: colors.muted, fontFamily }}>Thanks. Your feedback is on the Board.</Text>
        <BoardLink theme={theme} link={posted.link} />
        <PrimaryButton theme={theme} label="Done" disabled={false} onPress={onClose} />
      </Sheet>
    );
  }

  return (
    <Sheet title="Feedback" theme={theme} onClose={onClose}>
      <Field theme={theme} label="Your feedback" value={text} onChangeText={changeText} placeholder="What would make this better?" />
      {!postsOnly && matches.length > 0 ? (
        <View style={styles.list}>
          <SectionLabel theme={theme}>Already asked</SectionLabel>
          {matches.map((match) => {
            const isVoted = voted.has(match.id);
            const count = totalVotes(match);
            return (
              <View key={match.id} style={[styles.row, { borderColor: colors.muted, borderRadius: radius }]}>
                <Text style={[styles.matchTitle, label]}>{match.title}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${isVoted ? "Take back Vote on" : "Vote on"} ${match.title}`}
                  accessibilityState={{ selected: isVoted }}
                  onPress={() => void toggleVote(match)}
                  style={[
                    styles.vote,
                    { borderColor: colors.accent, borderRadius: radius, backgroundColor: isVoted ? colors.accent : "transparent" },
                  ]}
                >
                  <Text style={{ color: isVoted ? colors.background : colors.accent, fontFamily }}>
                    {`${isVoted ? "Voted" : "Vote"} ${count}`}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}
      <FailureLine theme={theme} failure={failure} />
      <PrimaryButton theme={theme} label="Post as new" disabled={posting || text.trim().length === 0} onPress={() => void post()} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: StyleSheet.hairlineWidth },
  matchTitle: { flex: 1, fontSize: 15 },
  vote: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
});
