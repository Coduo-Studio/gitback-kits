import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent } from "react";
import { CheckIcon, ChevronUpIcon, ClockIcon, ImageIcon, XIcon } from "lucide-react";
import { isEmail, matchQuery, MAX_POST_LENGTH } from "@gitback/core";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { GitbackKitClient, KitMatch, KitPost, PostAnswer, PostType } from "./client";
import { canAttach, IMAGE_REFUSED_LINE, type AttachedImage } from "./image";
import { AlertLine, CHECK_EMAIL_LINE, DoneStep, SEND_FAILED_LINE, StepClose } from "./parts";
import { rememberedEmail, rememberEmail } from "./storage";

export type FeedbackDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: GitbackKitClient;
  email?: string;
  appVersion: string;
  os: string;
};

const TYPES: { id: PostType; label: string; placeholder: string; sentTitle: string }[] = [
  { id: "feature", label: "Feature", placeholder: "What would you like to do?", sentTitle: "Feature request sent" },
  { id: "bug", label: "Bug", placeholder: "What went wrong?", sentTitle: "Bug report sent" },
  { id: "feedback", label: "Feedback", placeholder: "What is on your mind?", sentTitle: "Feedback sent" },
];

const SEND_LINES = {
  failed: SEND_FAILED_LINE,
  dropped: "Couldn't send this. Try rewording it.",
};

const VOTE_FAILED_LINE = "Couldn't save your Vote. Try again.";

type SendError = keyof typeof SEND_LINES;
type Step = { name: "write" } | { name: "matches"; matches: KitMatch[] } | { name: "sent"; url?: string } | { name: "held" };

const carriesFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

function flipped(ids: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(ids);
  if (!next.delete(id)) next.add(id);
  return next;
}

export function FeedbackDialog({ open, onOpenChange, ...flow }: FeedbackDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} className="gap-0 sm:max-w-[460px]">
        <FeedbackFlow {...flow} open={open} close={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type FlowProps = Omit<FeedbackDialogProps, "onOpenChange"> & { close: () => void };

function FeedbackFlow({ open, client, email: emailProp, appVersion, os, close }: FlowProps) {
  const [step, setStep] = useState<Step>({ name: "write" });
  const [type, setType] = useState<PostType>("feature");
  const [text, setText] = useState("");
  const [email, setEmail] = useState(() => rememberedEmail(emailProp));
  const [image, setImage] = useState<AttachedImage | null>(null);
  const [imageRefused, setImageRefused] = useState(false);
  const [emailRefused, setEmailRefused] = useState(false);
  const [sendError, setSendError] = useState<SendError | null>(null);
  const [busy, setBusy] = useState(false);
  const [voted, setVoted] = useState<ReadonlySet<string>>(new Set());
  const [voting, setVoting] = useState<ReadonlySet<string>>(new Set());
  const [voteFailed, setVoteFailed] = useState(false);
  const [answeredVotes, setAnsweredVotes] = useState<ReadonlyMap<string, number>>(new Map());
  const opening = useRef(new AbortController());
  const kind = TYPES.find((t) => t.id === type) ?? TYPES[0]!;

  useEffect(() => {
    if (!open) return;
    const thisOpening = new AbortController();
    opening.current = thisOpening;
    return () => thisOpening.abort();
  }, [open]);

  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url);
    },
    [image],
  );

  const draft = (): KitPost => ({
    type,
    text: text.trim(),
    ...(email.trim() ? { email: email.trim() } : {}),
    ...(image ? { image: image.file } : {}),
    ...(type === "bug" ? { appVersion, os } : {}),
  });

  const post = async () => {
    setBusy(true);
    const answer: PostAnswer = await client.post(draft()).catch(() => ({ kind: "failed" }));
    setBusy(false);
    if (answer.kind === "written" || answer.kind === "held") rememberEmail(email);
    if (answer.kind === "written") setStep({ name: "sent", url: answer.url });
    else if (answer.kind === "held") setStep({ name: "held" });
    else {
      setSendError(answer.kind);
      setStep({ name: "write" });
    }
  };

  const send = async () => {
    const refused = email.trim() !== "" && !isEmail(email.trim());
    setEmailRefused(refused);
    if (refused) return;
    if (sendError === "failed") return post();
    const { signal: closed } = opening.current;
    setSendError(null);
    setBusy(true);
    const matches = await client.findMatches(matchQuery(text)).catch(() => []);
    setBusy(false);
    if (closed.aborted) return;
    if (matches.length === 0) return post();
    setVoteFailed(false);
    setStep({ name: "matches", matches });
  };

  const flipVote = (id: string) => setVoted((current) => flipped(current, id));
  const flipVoting = (id: string) => setVoting((current) => flipped(current, id));

  const toggleVote = async ({ id }: KitMatch) => {
    const wasVoted = voted.has(id);
    setVoteFailed(false);
    flipVote(id);
    flipVoting(id);
    try {
      const votes = await (wasVoted ? client.removeVote(id) : client.vote(id));
      setAnsweredVotes((current) => new Map(current).set(id, votes));
    } catch {
      flipVote(id);
      setVoteFailed(true);
    }
    flipVoting(id);
  };

  const shownVotes = ({ id, votes }: KitMatch) => {
    const settled = answeredVotes.get(id) ?? votes;
    if (!voting.has(id)) return settled;
    return voted.has(id) ? settled + 1 : settled - 1;
  };

  const unlessBusy =
    <Args extends unknown[]>(change: (...args: Args) => void) =>
    (...args: Args) => {
      if (!busy) change(...args);
    };

  const attach = (file: File | undefined) => {
    if (!file) return;
    setImageRefused(!canAttach(file));
    if (!canAttach(file)) return;
    setImage({ file, url: URL.createObjectURL(file) });
  };

  const removeImage = () => {
    setImage(null);
    setImageRefused(false);
  };

  if (step.name === "matches")
    return (
      <MatchesStep
        matches={step.matches}
        shownVotes={shownVotes}
        voted={voted}
        voting={voting}
        voteFailed={voteFailed}
        onToggleVote={toggleVote}
        onBack={unlessBusy(() => setStep({ name: "write" }))}
        onPost={post}
        onDone={close}
        busy={busy}
      />
    );
  if (step.name === "sent") return <DoneStep icon={<CheckIcon />} title={kind.sentTitle} postUrl={step.url} onDone={close} />;
  if (step.name === "held")
    return <DoneStep icon={<ClockIcon />} title={kind.sentTitle} line="It will be public once the team approves it." onDone={close} />;

  return (
    <WriteStep
      type={type}
      onType={unlessBusy(setType)}
      placeholder={kind.placeholder}
      text={text}
      onText={unlessBusy(setText)}
      email={email}
      onEmail={unlessBusy(setEmail)}
      image={image}
      onAttach={unlessBusy(attach)}
      onRemoveImage={unlessBusy(removeImage)}
      imageRefused={imageRefused}
      device={type === "bug" ? `v${appVersion} · ${os}` : null}
      emailRefused={emailRefused}
      sendError={sendError}
      busy={busy}
      onSend={send}
    />
  );
}

type WriteStepProps = {
  type: PostType;
  onType: (type: PostType) => void;
  placeholder: string;
  text: string;
  onText: (text: string) => void;
  email: string;
  onEmail: (email: string) => void;
  image: AttachedImage | null;
  onAttach: (file: File | undefined) => void;
  onRemoveImage: () => void;
  imageRefused: boolean;
  device: string | null;
  emailRefused: boolean;
  sendError: SendError | null;
  busy: boolean;
  onSend: () => void;
};

function WriteStep(props: WriteStepProps) {
  const ready = props.text.trim() !== "" && !props.busy;
  const errorLine = props.emailRefused ? CHECK_EMAIL_LINE : props.sendError && SEND_LINES[props.sendError];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) props.onSend();
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3.5">
      <DialogTitle className="text-lg leading-6 font-semibold">Feedback &amp; Bugs</DialogTitle>
      <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <Button
            key={t.id}
            type="button"
            size="lg"
            variant={props.type === t.id ? "default" : "outline"}
            aria-pressed={props.type === t.id}
            aria-disabled={props.busy}
            className="rounded-full px-3.5"
            onClick={() => props.onType(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>
      <Composer {...props} />
      <Input
        type="email"
        aria-label="Email for replies, optional"
        placeholder="Email for replies (optional)"
        value={props.email}
        readOnly={props.busy}
        onChange={(event) => props.onEmail(event.target.value)}
        className="h-10"
      />
      {errorLine && <AlertLine>{errorLine}</AlertLine>}
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg" className="h-10 px-4">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" size="lg" className="h-10 px-4" disabled={!ready}>
          {props.sendError === "failed" ? "Try again" : "Send"}
        </Button>
      </div>
      <StepClose />
    </form>
  );
}

function Composer({ placeholder, text, onText, image, onAttach, onRemoveImage, imageRefused, device, busy }: WriteStepProps) {
  const [dragging, setDragging] = useState(false);
  const dragOver = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    setDragging(!busy);
  };
  const drop = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    setDragging(false);
    onAttach(event.dataTransfer.files[0]);
  };
  const paste = (event: ClipboardEvent) => {
    const file = event.clipboardData.files[0];
    if (!file) return;
    const pastedText = event.clipboardData.getData("text/plain");
    const textIsFileNames = pastedText.split(/[\r\n]/)[0] === file.name;
    if (pastedText !== "" && !textIsFileNames) return;
    event.preventDefault();
    onAttach(file);
  };
  return (
    <div
      onDragOver={dragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      className="relative rounded-lg border border-input bg-transparent focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30"
    >
      <Textarea
        aria-label="Message"
        placeholder={placeholder}
        value={text}
        maxLength={MAX_POST_LENGTH}
        readOnly={busy}
        onChange={(event) => onText(event.target.value)}
        onPaste={paste}
        className="h-30 resize-none border-0 bg-transparent p-3 shadow-none [field-sizing:fixed] focus-visible:ring-0 dark:bg-transparent"
      />
      {image && (
        <div className="relative mx-3 mb-1 h-15 w-22">
          <img src={image.url} alt="Attached image" className="size-full rounded-md border object-cover" />
          <Button
            type="button"
            variant="secondary"
            size="icon-xs"
            aria-label="Remove image"
            aria-disabled={busy}
            className="absolute -top-2 -right-2 rounded-full border"
            onClick={onRemoveImage}
          >
            <XIcon />
          </Button>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 py-1 pr-3 pl-1.5">
        <label className="relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ImageIcon className="size-4" aria-hidden />
          {image ? "Replace image" : "Add image"}
          <input
            type="file"
            aria-label="Image"
            disabled={busy}
            accept="image/png,image/jpeg"
            className="absolute inset-0 w-full cursor-pointer opacity-0"
            onChange={(event) => {
              onAttach(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {device && <span className="text-xs text-muted-foreground">{device}</span>}
      </div>
      {imageRefused && <AlertLine className="px-3 pb-2">{IMAGE_REFUSED_LINE}</AlertLine>}
      {dragging && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 rounded-lg border-[1.5px] border-dashed border-muted-foreground bg-muted text-sm font-medium">
          <ImageIcon className="size-4" aria-hidden />
          Drop image
        </div>
      )}
    </div>
  );
}

type MatchesStepProps = {
  matches: KitMatch[];
  shownVotes: (match: KitMatch) => number;
  voted: ReadonlySet<string>;
  voting: ReadonlySet<string>;
  voteFailed: boolean;
  onToggleVote: (match: KitMatch) => void;
  onBack: () => void;
  onPost: () => void;
  onDone: () => void;
  busy: boolean;
};

function MatchesStep({ matches, shownVotes, voted, voting, voteFailed, onToggleVote, onBack, onPost, onDone, busy }: MatchesStepProps) {
  const anyVote = matches.some((match) => voted.has(match.id));
  return (
    <div className="flex flex-col gap-4">
      <DialogTitle className="text-lg leading-6 font-semibold">Someone asked this already</DialogTitle>
      <ul className="flex max-h-70 flex-col gap-2 overflow-y-auto">
        {matches.map((match) => (
          <li key={match.id} className="flex items-center gap-3 rounded-lg border p-3">
            <Button
              type="button"
              variant={voted.has(match.id) ? "default" : "outline"}
              aria-label={`Vote on ${match.title}`}
              aria-pressed={voted.has(match.id)}
              disabled={voting.has(match.id)}
              className="h-13 w-12 flex-col gap-0"
              onClick={() => onToggleVote(match)}
            >
              <ChevronUpIcon aria-hidden />
              {shownVotes(match)}
            </Button>
            <span className="min-w-0 text-sm font-medium wrap-anywhere">{match.title}</span>
          </li>
        ))}
      </ul>
      {voteFailed && <AlertLine>{VOTE_FAILED_LINE}</AlertLine>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="lg" className="h-10 px-4" aria-disabled={busy} onClick={onBack}>
          Back
        </Button>
        <Button type="button" size="lg" className="h-10 px-4" disabled={busy || voting.size > 0} onClick={anyVote ? onDone : onPost}>
          {anyVote ? "Done" : "Send mine anyway"}
        </Button>
      </div>
      <StepClose />
    </div>
  );
}
