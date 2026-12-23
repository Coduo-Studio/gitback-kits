import { MAX_TITLE_LENGTH, type GitbackClient } from "@gitback/core";
import { useRef, useState } from "react";
import { Keyboard } from "react-native";
import { CancelPill, ErrorLine, PrimaryPill } from "../Look/controls";
import { DetailsField, TitleField, type FieldHandle } from "../Look/fields";
import { useModalMotion } from "../Look/motion";
import { ScreenshotSlot } from "../Look/ScreenshotSlot";
import { Footer, Shell, Well } from "../Look/Shell";
import { FAILURE_LINES, type Answer, type Draft, type Failure, type SavedPost } from "../posts";
import { chooseScreenshot, type Screenshot } from "../screenshot";
import { ResultStep } from "./ResultStep";

type PostModalProps = {
  client: GitbackClient;
  title: string;
  question: string;
  maxDetailsLength: number;
  capturedScreenshot?: Screenshot | null;
  send: (client: GitbackClient, draft: Draft) => Promise<Answer>;
  onClose: () => void;
};

export function PostModal({ client, title, question, maxDetailsLength, capturedScreenshot = null, send, onClose }: PostModalProps) {
  const motion = useModalMotion(onClose);
  const detailsField = useRef<FieldHandle>(null);
  const [draft, setDraft] = useState<Draft>({ title: "", details: "", screenshot: capturedScreenshot });
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [saved, setSaved] = useState<SavedPost | null>(null);

  const edit = (change: Partial<Draft>) => {
    if (failure || "screenshot" in change) motion.animateNextChange();
    setFailure(null);
    setDraft((current) => ({ ...current, ...change }));
  };

  const showFailure = (next: Failure) => {
    motion.animateNextChange();
    setFailure(next);
  };

  const addScreenshot = async () => {
    try {
      const screenshot = await chooseScreenshot();
      if (screenshot) edit({ screenshot });
    } catch {
      showFailure("offline");
    }
  };

  const submit = async () => {
    Keyboard.dismiss();
    motion.animateNextChange();
    setFailure(null);
    setSending(true);
    const answer = await send(client, draft);
    setSending(false);
    if (answer.kind === "failed") return showFailure(answer.failure);
    motion.animateNextChange();
    setSaved(answer);
  };

  return (
    <Shell motion={motion} locked={sending}>
      {saved ? (
        <ResultStep client={client} post={saved} animateNextChange={motion.animateNextChange} onDone={motion.close} />
      ) : (
        <>
          <Well title={title} busy={sending} onClose={motion.close}>
            <TitleField
              value={draft.title}
              onChangeText={(text) => edit({ title: text })}
              placeholder={question}
              maxLength={MAX_TITLE_LENGTH}
              editable={!sending}
              onSubmit={() => detailsField.current?.focus()}
            />
            <DetailsField
              ref={detailsField}
              value={draft.details}
              onChangeText={(text) => edit({ details: text })}
              placeholder="Details (optional)"
              maxLength={maxDetailsLength}
              editable={!sending}
            />
            <ScreenshotSlot
              uri={draft.screenshot?.uri ?? null}
              disabled={sending}
              onAdd={() => void addScreenshot()}
              onRemove={() => edit({ screenshot: null })}
            />
          </Well>
          {failure ? <ErrorLine>{FAILURE_LINES[failure]}</ErrorLine> : null}
          <Footer>
            <CancelPill label="Cancel" disabled={sending} onPress={motion.close} />
            <PrimaryPill label="Send" busyLabel={sending ? "Sending" : undefined} disabled={draft.title.trim().length === 0} onPress={() => void submit()} />
          </Footer>
        </>
      )}
    </Shell>
  );
}
