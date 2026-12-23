import type { GitbackClient } from "@gitback/core";
import { ACTION_TITLES, QUESTIONS } from "../actions";
import { sendBug } from "../posts";
import type { Screenshot } from "../screenshot";
import { PostModal } from "./PostModal";

export function BugModal({ client, capturedScreenshot, onClose }: { client: GitbackClient; capturedScreenshot: Screenshot | null; onClose: () => void }) {
  return (
    <PostModal
      client={client}
      action="bug"
      title={ACTION_TITLES.bug}
      question={QUESTIONS.bug}
      capturedScreenshot={capturedScreenshot}
      send={sendBug}
      onClose={onClose}
    />
  );
}
