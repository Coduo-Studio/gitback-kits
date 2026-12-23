import type { GitbackClient } from "@gitback/core";
import { ACTION_TITLES, QUESTIONS } from "../actions";
import { sendFeedback } from "../posts";
import { PostModal } from "./PostModal";

export function FeedbackModal({ client, onClose }: { client: GitbackClient; onClose: () => void }) {
  return <PostModal client={client} action="feedback" title={ACTION_TITLES.feedback} question={QUESTIONS.feedback} send={sendFeedback} onClose={onClose} />;
}
