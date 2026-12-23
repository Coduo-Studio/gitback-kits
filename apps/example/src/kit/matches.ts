import { matchQuery, type FeedbackMatch, type GitbackClient } from "@gitback/core";
import { useEffect, useRef, useState } from "react";

export const MATCH_DELAY_MS = 300;
export const MAX_SHOWN_MATCHES = 3;

export type Match = { id: string; title: string; votes: number };
export type Matches = "none" | "loading" | readonly Match[];

const totalVotes = ({ web, app }: FeedbackMatch["votes"]) => web + app;
const isList = (matches: Matches): matches is readonly Match[] => typeof matches !== "string";

function withShownVotes(found: Match[], shown: Matches, votedSinceLookup: ReadonlySet<string>): Match[] {
  if (!isList(shown)) return found;
  return found.map((match) => (votedSinceLookup.has(match.id) ? (shown.find(({ id }) => id === match.id) ?? match) : match));
}

export function useMatches(client: GitbackClient, animateNextChange: () => void) {
  const [matches, setMatches] = useState<Matches>("none");
  const [voted, setVoted] = useState<ReadonlySet<string>>(new Set());
  const lookup = useRef<{ query: string | null; answered: boolean; timer?: ReturnType<typeof setTimeout> }>({ query: null, answered: false });
  const voting = useRef(new Set<string>());
  const votedSinceLookup = useRef(new Set<string>());

  useEffect(() => {
    const current = lookup.current;
    return () => clearTimeout(current.timer);
  }, []);

  const show = (next: Matches) => {
    if (next === matches) return;
    animateNextChange();
    setMatches(next);
  };

  const find = async (query: string) => {
    votedSinceLookup.current = new Set(voting.current);
    const result = await client["feedback-matches"]({ q: query });
    if (lookup.current.query !== query) return;
    lookup.current.answered = true;
    const found = result.ok ? result.data.matches.slice(0, MAX_SHOWN_MATCHES).map(({ id, title, votes }) => ({ id, title, votes: totalVotes(votes) })) : [];
    animateNextChange();
    setMatches((shown) => (found.length > 0 ? withShownVotes(found, shown, votedSinceLookup.current) : "none"));
  };

  const lookUp = (title: string) => {
    const query = matchQuery(title);
    if (query === lookup.current.query) return;
    clearTimeout(lookup.current.timer);
    lookup.current.query = query;
    if (!query) {
      lookup.current.answered = false;
      show("none");
      return;
    }
    if (!lookup.current.answered) show("loading");
    lookup.current.timer = setTimeout(() => void find(query), MATCH_DELAY_MS);
  };

  const stopLookingUp = () => {
    clearTimeout(lookup.current.timer);
    lookup.current.query = null;
    if (matches === "loading") show("none");
  };

  const showVote = (id: string, isVoted: boolean, votes: number) => {
    setVoted((current) => {
      const next = new Set(current);
      if (isVoted) next.add(id);
      else next.delete(id);
      return next;
    });
    setMatches((shown) => (isList(shown) ? shown.map((match) => (match.id === id ? { ...match, votes } : match)) : shown));
  };

  const toggleVote = async ({ id, votes }: Match) => {
    if (voting.current.has(id)) return;
    voting.current.add(id);
    votedSinceLookup.current.add(id);
    const wasVoted = voted.has(id);
    showVote(id, !wasVoted, Math.max(0, votes + (wasVoted ? -1 : 1)));
    const result = await client[wasVoted ? "votes-delete" : "votes-post"]({ subjectId: id });
    voting.current.delete(id);
    if (result.ok) showVote(id, result.data.voted, totalVotes(result.data.votes));
    else showVote(id, wasVoted, votes);
  };

  return { matches, voted, lookUp, stopLookingUp, toggleVote };
}
