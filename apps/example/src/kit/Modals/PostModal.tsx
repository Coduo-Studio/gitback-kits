import type { GitbackClient } from "@gitback/core";
import { useRef, useState } from "react";
import type { GitbackAction } from "../actions";
import { DetailsField, TitleField, type FieldHandle } from "../Look/fields";
import { MatchRows } from "../Look/MatchRows";
import { useModalMotion } from "../Look/motion";
import { ScreenshotSlot } from "../Look/ScreenshotSlot";
import { Shell, Well } from "../Look/Shell";
import { useMatches } from "../matches";
import { fieldLimits, fitsAction, type Answer, type Draft } from "../posts";
import { chooseScreenshot, type Screenshot } from "../screenshot";
import { useSending } from "../sending";
import { ResultStep } from "./ResultStep";
import { WriteFooter } from "./WriteFooter";

type PostModalProps = {
  client: GitbackClient;
  action: GitbackAction;
  title: string;
  question: string;
  capturedScreenshot?: Screenshot | null;
  showsMatches?: boolean;
  send: (client: GitbackClient, draft: Draft) => Promise<Answer>;
  onClose: () => void;
};

export function PostModal({ client, action, title, question, capturedScreenshot = null, showsMatches = false, send, onClose }: PostModalProps) {
  const motion = useModalMotion(onClose);
  const detailsField = useRef<FieldHandle>(null);
  const [draft, setDraft] = useState<Draft>({ title: "", details: "", screenshot: capturedScreenshot });
  const { sending, failure, sent, submit, showFailure, clearFailure } = useSending(motion, () => send(client, draft));
  const { matches, voted, lookUp, stopLookingUp, toggleVote } = useMatches(client, motion.animateNextChange);

  const limits = fieldLimits(action, draft);

  const edit = (change: Partial<Draft>) => {
    if ("screenshot" in change) motion.animateNextChange();
    clearFailure();
    setDraft((current) => ({ ...current, ...change }));
  };

  const editTitle = (text: string) => {
    edit({ title: text });
    if (showsMatches) lookUp(text);
  };

  const addScreenshot = async () => {
    try {
      const screenshot = await chooseScreenshot();
      if (screenshot) edit({ screenshot });
    } catch {
      showFailure("offline");
    }
  };

  const sendDraft = () => {
    stopLookingUp();
    void submit();
  };

  return (
    <Shell motion={motion} locked={sending}>
      {sent ? (
        <ResultStep client={client} post={sent} animateNextChange={motion.animateNextChange} onDone={motion.close} />
      ) : (
        <>
          <MatchRows matches={matches} voted={voted} disabled={sending} onToggleVote={(match) => void toggleVote(match)} />
          <Well title={title} busy={sending} onClose={motion.close}>
            <TitleField
              value={draft.title}
              onChangeText={editTitle}
              placeholder={question}
              maxLength={limits.title}
              editable={!sending}
              onSubmit={() => detailsField.current?.focus()}
            />
            <DetailsField
              ref={detailsField}
              value={draft.details}
              onChangeText={(text) => edit({ details: text })}
              placeholder="Details (optional)"
              maxLength={limits.details}
              editable={!sending}
            />
            <ScreenshotSlot
              uri={draft.screenshot?.uri ?? null}
              disabled={sending}
              onAdd={() => void addScreenshot()}
              onRemove={() => edit({ screenshot: null })}
            />
          </Well>
          <WriteFooter
            failure={failure}
            sending={sending}
            canSend={draft.title.trim().length > 0 && fitsAction(action, draft)}
            closeLabel={voted.size > 0 ? "Done" : "Cancel"}
            onClose={motion.close}
            onSend={sendDraft}
          />
        </>
      )}
    </Shell>
  );
}
