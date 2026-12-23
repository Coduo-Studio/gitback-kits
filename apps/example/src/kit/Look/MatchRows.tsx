import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Match, Matches } from "../matches";
import { BUSY_OPACITY, pressedScale, TAP_AREA, Tint, TINT } from "./controls";
import { rowRadius, useTheme, wellRadius } from "./theme";

export const MATCH_ROWS_TEST_ID = "gitback-match-rows";
export const SKELETON_ROW_TEST_ID = "gitback-skeleton-row";

const SKELETON_WIDTHS = [150, 190, 120] as const;
const VOTE = { height: 32, minWidth: 78 } as const;
const BAR_HEIGHT = 12;
const SHRINKS_BEFORE_THE_WELL = 1000;

type MatchRowsProps = { matches: Matches; voted: ReadonlySet<string>; disabled: boolean; onPage?: boolean; onToggleVote: (match: Match) => void };

export function MatchRows({ matches, voted, disabled, onPage = false, onToggleVote }: MatchRowsProps) {
  const theme = useTheme();
  if (matches === "none") return null;
  return (
    <ScrollView
      testID={MATCH_ROWS_TEST_ID}
      keyboardShouldPersistTaps="always"
      alwaysBounceVertical={false}
      style={[styles.rows, onPage ? { borderRadius: wellRadius(theme) } : { borderRadius: rowRadius(theme), marginBottom: 8 }]}
      contentContainerStyle={gapOf(onPage)}
    >
      {matches === "loading" ? (
        <SkeletonRows onPage={onPage} />
      ) : (
        matches.map((match) => (
          <Row key={match.id} onPage={onPage}>
            <Text numberOfLines={2} style={[styles.title, { color: theme.colors.text, fontFamily: theme.fontFamily }]}>
              {match.title}
            </Text>
            <VoteButton match={match} voted={voted.has(match.id)} disabled={disabled} onPress={() => onToggleVote(match)} />
          </Row>
        ))
      )}
    </ScrollView>
  );
}

const gapOf = (onPage: boolean) => (onPage ? styles.pageContent : styles.content);

function Row({ onPage, children }: { onPage: boolean; children: ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.row, onPage && styles.pageRow, { backgroundColor: theme.colors.background, borderRadius: onPage ? wellRadius(theme) : rowRadius(theme) }]}>{children}</View>;
}

function SkeletonRows({ onPage }: { onPage: boolean }) {
  const { radius } = useTheme();
  return (
    <View accessible accessibilityLabel="Looking for matches" accessibilityState={{ busy: true }} accessibilityLiveRegion="polite" style={gapOf(onPage)}>
      {SKELETON_WIDTHS.map((width) => (
        <View key={width} testID={SKELETON_ROW_TEST_ID}>
          <Row onPage={onPage}>
            <View style={styles.barRoom}>
              <View style={{ width, height: BAR_HEIGHT }}>
                <Tint opacity={TINT.strong} radius={BAR_HEIGHT / 2} />
              </View>
            </View>
            <View style={styles.ghost}>
              <Tint opacity={TINT.quiet} radius={radius} />
            </View>
          </Row>
        </View>
      ))}
    </View>
  );
}

const voteLabel = ({ title, votes }: Match, voted: boolean) => `${voted ? "Take back Vote" : "Vote"} on ${title}, ${votes} ${votes === 1 ? "Vote" : "Votes"}`;

function VoteButton({ match, voted, disabled, onPress }: { match: Match; voted: boolean; disabled: boolean; onPress: () => void }) {
  const { colors, fontFamily, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={voteLabel(match, voted)}
      disabled={disabled}
      hitSlop={(TAP_AREA - VOTE.height) / 2}
      onPress={onPress}
      style={({ pressed }) => [
        styles.vote,
        { borderColor: colors.accent, borderRadius: radius, opacity: disabled ? BUSY_OPACITY : 1 },
        (voted || pressed) && { backgroundColor: colors.accent },
        pressedScale(pressed),
      ]}
    >
      {({ pressed }) => (
        <Text numberOfLines={1} style={[styles.voteLabel, { color: voted || pressed ? colors.background : colors.accent, fontFamily }]}>
          {voted ? "Voted" : "Vote"} {match.votes}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rows: { flexGrow: 0, flexShrink: SHRINKS_BEFORE_THE_WELL },
  content: { gap: 4 },
  pageContent: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, padding: 8, paddingLeft: 20 },
  pageRow: { minHeight: 52, padding: 10, paddingLeft: 20 },
  title: { flex: 1, fontSize: 15, lineHeight: 20 },
  barRoom: { flex: 1 },
  ghost: { width: VOTE.minWidth, height: VOTE.height },
  vote: { ...VOTE, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, borderWidth: 1 },
  voteLabel: { fontSize: 14, lineHeight: 18, fontWeight: "600" },
});
