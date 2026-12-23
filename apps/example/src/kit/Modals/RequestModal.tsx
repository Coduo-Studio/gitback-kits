import { MAX_POST_LENGTH, type GitbackClient } from "@gitback/core";
import { ACTION_TITLES } from "../actions";
import { sendRequest } from "../posts";
import { PostModal } from "./PostModal";

export function RequestModal({ client, onClose }: { client: GitbackClient; onClose: () => void }) {
  return (
    <PostModal
      client={client}
      title={ACTION_TITLES.request}
      question="What would you like to do?"
      maxDetailsLength={MAX_POST_LENGTH}
      showsMatches
      send={sendRequest}
      onClose={onClose}
    />
  );
}
