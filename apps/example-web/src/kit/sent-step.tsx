import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRightIcon } from "lucide-react";
import { isEmail } from "@gitback/core";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { GitbackKitClient } from "./client";
import { AlertLine, CHECK_EMAIL_LINE, SEND_FAILED_LINE } from "./parts";
import { rememberedEmail, rememberEmail } from "./storage";

export type SentPost = { id: string; title: string; held: boolean; url?: string };

const EMAIL_PROBLEM_LINES = {
  invalid: CHECK_EMAIL_LINE,
  failed: SEND_FAILED_LINE,
};

type EmailProblem = keyof typeof EMAIL_PROBLEM_LINES;

type SentStepProps = { client: GitbackKitClient; heading: string; post: SentPost; emailProp?: string; close: () => void };

export function SentStep({ client, heading, post, emailProp, close }: SentStepProps) {
  const [submitted, setSubmitted] = useState(false);
  const [typedEmail, setEmail] = useState<string | null>(null);
  const offered = rememberedEmail(emailProp);
  const filledIn = submitted ? "" : offered;
  const email = typedEmail ?? offered;
  const [savedEmail, setSavedEmail] = useState<string | null>(null);
  const [problem, setProblem] = useState<EmailProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const onScreen = useRef(false);
  const typed = email.trim();

  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);

  const changeEmail = (next: string) => {
    if (busy) return;
    setEmail(next);
    setProblem(null);
  };

  const succeeds = async (request: () => Promise<{ kind: string }>) => {
    setProblem(null);
    setBusy(true);
    const { kind } = await request().catch(() => ({ kind: "failed" }));
    setBusy(false);
    if (kind === "failed") setProblem("failed");
    return kind !== "failed";
  };

  const save = async () => {
    if (!isEmail(typed)) {
      setProblem("invalid");
      return false;
    }
    const saved = await succeeds(() => client.saveEmail({ postId: post.id, email: typed }));
    if (saved) rememberEmail(typed);
    return saved;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || typed === "") return;
    setSubmitted(true);
    if (await save()) setSavedEmail(typed);
  };

  const stop = async () => {
    if (!(await succeeds(() => client.stopEmails(post.id)))) return;
    setSavedEmail(null);
    setEmail("");
  };

  const finish = async () => {
    const nothingToSave = savedEmail !== null || typed === "" || typed === filledIn.trim();
    if (nothingToSave) return close();
    if ((await save()) && onScreen.current) close();
  };

  return (
    <div className="flex min-h-0 flex-col gap-4 sm:p-1">
      <div className="flex shrink-0 flex-col gap-1.5">
        <DialogTitle className="text-lg leading-6 font-semibold">{heading}</DialogTitle>
        {post.held && <p className="text-sm text-muted-foreground">It will be public once the team approves it.</p>}
      </div>
      <div className="-m-1 flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-1">
        <div className="flex min-h-9 shrink-0 items-center justify-between gap-3">
          <span className="min-w-0 text-sm font-medium wrap-anywhere">{post.title}</span>
          {post.url && (
            <Button asChild variant="outline" size="lg" className="px-4">
              <a href={post.url} target="_blank" rel="noreferrer">
                View post
                <ArrowUpRightIcon className="size-3.5" aria-hidden />
              </a>
            </Button>
          )}
        </div>
        <div className="h-px shrink-0 bg-border" />
        <div aria-live="polite" className="shrink-0">
          {savedEmail === null ? (
            <form noValidate onSubmit={submit} className="flex gap-2">
              <Input
                type="email"
                aria-label="Email for replies"
                placeholder="Email for replies"
                value={email}
                readOnly={busy}
                onChange={(event) => changeEmail(event.target.value)}
                className="h-10 min-w-0 flex-1 px-3"
              />
              <Button
                type="submit"
                variant="outline"
                size="lg"
                className={cn("h-10 px-4", !isEmail(typed) && "opacity-50")}
                disabled={busy || typed === ""}
              >
                Save
              </Button>
            </form>
          ) : (
            <div className="flex h-10 items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground">Replies go to</div>
                <div title={savedEmail} className="truncate text-sm">
                  {savedEmail}
                </div>
              </div>
              <Button type="button" variant="outline" size="lg" className="px-4" disabled={busy} onClick={stop}>
                Stop emails
              </Button>
            </div>
          )}
        </div>
      </div>
      {problem && <AlertLine className="shrink-0">{EMAIL_PROBLEM_LINES[problem]}</AlertLine>}
      <div className="flex shrink-0 justify-end">
        <Button type="button" size="lg" className="h-10 px-4" disabled={busy} onClick={finish}>
          Done
        </Button>
      </div>
    </div>
  );
}
