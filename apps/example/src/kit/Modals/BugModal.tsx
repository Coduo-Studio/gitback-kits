import type { GitbackClient } from "@gitback/core";
import { ACTION_TITLES } from "../actions";
import { MAX_BUG_DETAILS_LENGTH, sendBug } from "../posts";
import type { Screenshot } from "../screenshot";
import { PostModal } from "./PostModal";

export function BugModal({ client, capturedScreenshot, onClose }: { client: GitbackClient; capturedScreenshot: Screenshot | null; onClose: () => void }) {
  return (
    <PostModal
      client={client}
      title={ACTION_TITLES.bug}
      question="What went wrong?"
      maxDetailsLength={MAX_BUG_DETAILS_LENGTH}
      capturedScreenshot={capturedScreenshot}
      send={sendBug}
      onClose={onClose}
    />
  );
}
