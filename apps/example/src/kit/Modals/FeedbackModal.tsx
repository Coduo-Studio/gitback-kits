import { MAX_POST_LENGTH, type GitbackClient } from "@gitback/core";
import { ACTION_TITLES } from "../actions";
import { sendFeedback } from "../posts";
import { PostModal } from "./PostModal";

export function FeedbackModal({ client, onClose }: { client: GitbackClient; onClose: () => void }) {
  return <PostModal client={client} title={ACTION_TITLES.feedback} question="What is on your mind?" maxDetailsLength={MAX_POST_LENGTH} send={sendFeedback} onClose={onClose} />;
}
