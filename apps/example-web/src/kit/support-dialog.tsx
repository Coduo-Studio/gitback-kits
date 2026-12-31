import { useState, type FormEvent } from "react";
import { CheckIcon } from "lucide-react";
import { isEmail, MAX_SUPPORT_MESSAGE_LENGTH } from "@gitback/core";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { GitbackKitClient, SupportAnswer } from "./client";
import { AlertLine, CHECK_EMAIL_LINE, DoneStep, PoweredByGitback, SEND_FAILED_LINE, StepClose, useBadgeHref } from "./parts";
import { rememberedEmail, rememberEmail } from "./storage";
import { FIT_ABOVE_KEYBOARD, useAboveKeyboardStyle } from "./visible-viewport";

const NOT_MAILED_LINE = " We couldn’t email you a confirmation.";

export type SupportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: GitbackKitClient;
  email?: string;
};

export function SupportDialog({ open, onOpenChange, client, email }: SupportDialogProps) {
  const aboveKeyboard = useAboveKeyboardStyle();
  const [busy, setBusy] = useState(false);
  const changeOpen = (next: boolean) => {
    if (next || !busy) onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        style={aboveKeyboard}
        className={cn("gap-0 overflow-y-auto overscroll-contain sm:max-w-[460px]", FIT_ABOVE_KEYBOARD)}
      >
        <SupportFlow client={client} emailProp={email} busy={busy} setBusy={setBusy} close={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SupportFlow({
  client,
  emailProp,
  busy,
  setBusy,
  close,
}: {
  client: GitbackKitClient;
  emailProp?: string;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  close: () => void;
}) {
  const badgeHref = useBadgeHref(client);
  const [text, setText] = useState("");
  const [typedEmail, setEmail] = useState<string | null>(null);
  const email = typedEmail ?? rememberedEmail(emailProp);
  const [sent, setSent] = useState<{ to: string; mailed: boolean } | null>(null);
  const [emailRefused, setEmailRefused] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = text.trim() !== "" && email.trim() !== "" && !busy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const replyTo = email.trim();
    setEmailRefused(!isEmail(replyTo));
    if (!isEmail(replyTo)) return;
    setBusy(true);
    const answer: SupportAnswer = await client.sendToSupport({ message: text.trim(), email: replyTo }).catch(() => ({ kind: "failed" }));
    setBusy(false);
    setFailed(answer.kind === "failed");
    if (answer.kind === "failed") return;
    rememberEmail(replyTo);
    setSent({ to: replyTo, mailed: answer.mailed });
  };

  if (sent !== null)
    return <DoneStep icon={<CheckIcon />} title="Message sent" line={`We’ll reply to ${sent.to}.${sent.mailed ? "" : NOT_MAILED_LINE}`} onDone={close} />;

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3.5">
      <DialogTitle className="text-lg leading-6 font-semibold">Support</DialogTitle>
      <Textarea
        aria-label="Message"
        placeholder="How can we help?"
        value={text}
        maxLength={MAX_SUPPORT_MESSAGE_LENGTH}
        readOnly={busy}
        onChange={(event) => setText(event.target.value)}
        className="h-35 resize-none p-3 [field-sizing:fixed]"
      />
      {(emailRefused || failed) && <AlertLine>{emailRefused ? CHECK_EMAIL_LINE : SEND_FAILED_LINE}</AlertLine>}
      <div className="flex gap-2">
        <Input
          type="email"
          aria-label="Your email"
          placeholder="Your email"
          value={email}
          readOnly={busy}
          onChange={(event) => setEmail(event.target.value)}
          className="h-10 min-w-0 flex-1"
        />
        <Button type="submit" size="lg" className="h-10 px-4" disabled={!ready}>
          {failed ? "Try again" : "Send"}
        </Button>
      </div>
      {badgeHref && <PoweredByGitback href={badgeHref} className="self-center" />}
      <StepClose />
    </form>
  );
}
