import { useEffect, useRef, useState } from "react";
import type { GitbackKitClient, KitMatch, PostType } from "./client";

export const MIN_SEARCHED_TITLE_LENGTH = 3;
export const SEARCH_DELAY_MS = 300;
export const MAX_SHOWN_MATCHES = 3;

export type MatchRow = KitMatch & { voted: boolean; votePending: boolean };

type Found = "none" | "first-search" | readonly KitMatch[];
type Search = { query: string };
type MyVote = { voted: boolean; pending: boolean; votes?: number };

const NO_VOTE: MyVote = { voted: false, pending: false };

export function useMatches(client: GitbackKitClient) {
  const [found, setFound] = useState<Found>("none");
  const [myVotes, setMyVotes] = useState<ReadonlyMap<string, MyVote>>(new Map());
  const [failedVoteId, setFailedVoteId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestSearch = useRef<Search | null>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const search = async (query: string) => {
    const thisSearch = { query };
    latestSearch.current = thisSearch;
    setFound((shown) => (shown === "none" ? "first-search" : shown));
    const matches = await client.findMatches(query).catch(() => null);
    if (latestSearch.current !== thisSearch) return;
    if (matches === null) latestSearch.current = null;
    setFound((matches ?? []).slice(0, MAX_SHOWN_MATCHES));
  };

  const lookUp = (type: PostType, title: string) => {
    clearTimeout(timer.current);
    const query = title.trim();
    if (query === latestSearch.current?.query) return;
    latestSearch.current = null;
    if (query.length < MIN_SEARCHED_TITLE_LENGTH) setFound("none");
    else if (type === "feature") timer.current = setTimeout(() => void search(query), SEARCH_DELAY_MS);
  };

  const setMyVote = (id: string, vote: MyVote) => setMyVotes((current) => new Map(current).set(id, vote));

  const toggleVote = async ({ id, votes, voted, votePending }: MatchRow) => {
    if (votePending) return;
    const before = myVotes.get(id) ?? NO_VOTE;
    setFailedVoteId(null);
    setMyVote(id, { voted: !voted, pending: true, votes: voted ? votes - 1 : votes + 1 });
    try {
      const answered = await (voted ? client.removeVote(id) : client.vote(id));
      setMyVote(id, { voted: !voted, pending: false, votes: answered });
    } catch {
      setMyVote(id, before);
      setFailedVoteId(id);
    }
  };

  const rows: MatchRow[] =
    typeof found === "string"
      ? []
      : found.map((match) => {
          const { voted, pending, votes = match.votes } = myVotes.get(match.id) ?? NO_VOTE;
          return { ...match, votes, voted, votePending: pending };
        });

  return { rows, firstSearch: found === "first-search", failedVoteId, lookUp, toggleVote };
}
