import { useState } from "react";
import { Keyboard } from "react-native";
import type { ModalMotion } from "./Look/motion";
import type { FailedSend, Failure } from "./posts";

const hasFailed = (answer: object): answer is FailedSend => "failure" in answer;

export function useSending<Sent extends object>(motion: ModalMotion, send: () => Promise<Sent | FailedSend>) {
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);

  const showFailure = (next: Failure) => {
    motion.animateNextChange();
    setFailure(next);
  };

  const clearFailure = () => {
    if (!failure) return;
    motion.animateNextChange();
    setFailure(null);
  };

  const submit = async () => {
    Keyboard.dismiss();
    motion.animateNextChange();
    setFailure(null);
    setSending(true);
    const answer = await send();
    setSending(false);
    if (hasFailed(answer)) return showFailure(answer.failure);
    motion.animateNextChange();
    setSent(() => answer);
  };

  return { sending, failure, sent, submit, showFailure, clearFailure };
}
