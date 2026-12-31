import { isEmail, MAX_EMAIL_LENGTH, MAX_SUPPORT_MESSAGE_LENGTH, type GitbackClient } from "@gitback/core";
import { useState } from "react";
import { ACTION_TITLES, QUESTIONS } from "../actions";
import { PrimaryPill } from "../Look/controls";
import { EmailField, MessageField } from "../Look/fields";
import { useModalMotion } from "../Look/motion";
import { SupportSentCard } from "../Look/ResultCards";
import { Footer, Shell, Well } from "../Look/Shell";
import { sendSupport } from "../posts";
import { useSending } from "../sending";
import { WriteFooter } from "./WriteFooter";

export function SupportModal({ client, onClose }: { client: GitbackClient; onClose: () => void }) {
  const motion = useModalMotion(onClose);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const { sending, failure, sent, submit, clearFailure } = useSending(motion, () => sendSupport(client, { message, email }));

  return (
    <Shell motion={motion} locked={sending}>
      {sent ? (
        <>
          <SupportSentCard email={sent.email} mailed={sent.mailed} />
          <Footer>
            <PrimaryPill label="Done" onPress={motion.close} />
          </Footer>
        </>
      ) : (
        <>
          <Well title={ACTION_TITLES.support} busy={sending} onClose={motion.close}>
            <MessageField
              value={message}
              onChangeText={(text) => {
                setMessage(text);
                clearFailure();
              }}
              placeholder={QUESTIONS.support}
              maxLength={MAX_SUPPORT_MESSAGE_LENGTH}
              editable={!sending}
            />
            <EmailField
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                clearFailure();
              }}
              placeholder="Your email"
              maxLength={MAX_EMAIL_LENGTH}
              editable={!sending}
            />
          </Well>
          <WriteFooter
            failure={failure}
            sending={sending}
            canSend={message.trim().length > 0 && isEmail(email.trim())}
            centerBadge
            onClose={motion.close}
            onSend={() => void submit()}
          />
        </>
      )}
    </Shell>
  );
}
