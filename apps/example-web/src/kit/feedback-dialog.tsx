import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import { ImageIcon, LoaderCircleIcon, XIcon } from "lucide-react";
import { MAX_POST_LENGTH, MAX_TITLE_LENGTH } from "@gitback/core";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { GitbackKitClient, KitPost, PostAnswer, PostType } from "./client";
import { canAttach, IMAGE_REFUSED_LINE, type AttachedImage } from "./image";
import { useMatches, type MatchRow } from "./matches";
import { AlertLine, PoweredByGitback, SEND_FAILED_LINE, StepClose, useBadgeHref } from "./parts";
import { SentStep, type SentPost } from "./sent-step";
import { FIT_ABOVE_KEYBOARD, useAboveKeyboardStyle } from "./visible-viewport";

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

const BLANK_LINE_LENGTH = 2;
export const MAX_DETAILS_LENGTH = MAX_POST_LENGTH - MAX_TITLE_LENGTH - BLANK_LINE_LENGTH;

const VOTE_FAILED_LINE = "Couldn't save your Vote. Try again.";

type SendError = keyof typeof SEND_LINES;
type Step = { name: "write" } | { name: "sent"; post: SentPost };

const KEY_CODE_TAKEN_BY_INPUT_METHOD = 229;

const carriesFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

export function FeedbackDialog({ open, onOpenChange, ...flow }: FeedbackDialogProps) {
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
        className={cn("flex flex-col gap-0 sm:max-w-[460px]", FIT_ABOVE_KEYBOARD)}
      >
        <FeedbackFlow {...flow} busy={busy} setBusy={setBusy} close={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type FlowProps = Omit<FeedbackDialogProps, "open" | "onOpenChange"> & { busy: boolean; setBusy: (busy: boolean) => void; close: () => void };

function FeedbackFlow({ client, email, appVersion, os, busy, setBusy, close }: FlowProps) {
  const badgeHref = useBadgeHref(client);
  const [step, setStep] = useState<Step>({ name: "write" });
  const [type, setType] = useState<PostType>("feature");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [image, setImage] = useState<AttachedImage | null>(null);
  const [imageRefused, setImageRefused] = useState(false);
  const [sendError, setSendError] = useState<SendError | null>(null);
  const matches = useMatches(client);
  const kind = TYPES.find((t) => t.id === type) ?? TYPES[0]!;
  const searchable = type === "feature";

  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url);
    },
    [image],
  );

  const draft = (): KitPost => ({
    type,
    title: title.trim(),
    ...(details.trim() ? { details: details.trim() } : {}),
    ...(image ? { image: image.file } : {}),
    ...(type === "bug" ? { appVersion, os } : {}),
  });

  const send = async () => {
    if (sendError === "dropped") setSendError(null);
    setBusy(true);
    const post = draft();
    const answer: PostAnswer = await client.post(post).catch(() => ({ kind: "failed" }));
    setBusy(false);
    if (answer.kind === "written") setStep({ name: "sent", post: { id: answer.id, title: post.title, held: false, url: answer.url } });
    else if (answer.kind === "held") setStep({ name: "sent", post: { id: answer.id, title: post.title, held: true } });
    else setSendError(answer.kind);
  };

  const unlessBusy =
    <Args extends unknown[]>(change: (...args: Args) => void) =>
    (...args: Args) => {
      if (!busy) change(...args);
    };

  const changeType = (next: PostType) => {
    setType(next);
    matches.lookUp(next, title);
  };

  const changeTitle = (next: string) => {
    setTitle(next);
    matches.lookUp(type, next);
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

  if (step.name === "sent")
    return <SentStep client={client} heading={kind.sentTitle} post={step.post} emailProp={email} close={close} />;

  return (
    <WriteStep
      type={type}
      onType={unlessBusy(changeType)}
      placeholder={kind.placeholder}
      title={title}
      onTitle={unlessBusy(changeTitle)}
      details={details}
      onDetails={unlessBusy(setDetails)}
      image={image}
      onAttach={unlessBusy(attach)}
      onRemoveImage={unlessBusy(removeImage)}
      imageRefused={imageRefused}
      device={type === "bug" ? `v${appVersion} · ${os}` : null}
      lookingForMatches={searchable && matches.firstSearch}
      matches={searchable ? matches.rows : []}
      failedVoteId={matches.failedVoteId}
      onToggleVote={unlessBusy(matches.toggleVote)}
      sendError={sendError}
      busy={busy}
      onSend={send}
      onDone={close}
      badgeHref={badgeHref}
    />
  );
}

type WriteStepProps = {
  type: PostType;
  onType: (type: PostType) => void;
  placeholder: string;
  title: string;
  onTitle: (title: string) => void;
  details: string;
  onDetails: (details: string) => void;
  image: AttachedImage | null;
  onAttach: (file: File | undefined) => void;
  onRemoveImage: () => void;
  imageRefused: boolean;
  device: string | null;
  lookingForMatches: boolean;
  matches: MatchRow[];
  failedVoteId: string | null;
  onToggleVote: (match: MatchRow) => void;
  sendError: SendError | null;
  busy: boolean;
  onSend: () => void;
  onDone: () => void;
  badgeHref: string | null;
};

function WriteStep(props: WriteStepProps) {
  const { matches, busy } = props;
  const ready = props.title.trim() !== "" && !busy;
  const anyVoted = matches.some((match) => match.voted);
  const votePending = matches.some((match) => match.votePending);
  const voteFailed = matches.some((match) => match.id === props.failedVoteId);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) props.onSend();
  };
  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-col gap-3.5 sm:p-1">
      <DialogTitle className="shrink-0 text-lg leading-8 font-semibold">Feedback &amp; Bugs</DialogTitle>
      <div className="-m-1 flex min-h-0 flex-col gap-3.5 overflow-y-auto overscroll-contain p-1">
        <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <Button
              key={t.id}
              type="button"
              size="lg"
              variant={props.type === t.id ? "default" : "outline"}
              aria-pressed={props.type === t.id}
              aria-disabled={busy}
              className={cn("rounded-full px-3.5", props.type !== t.id && "dark:bg-transparent")}
              onClick={() => props.onType(t.id)}
            >
              {t.label}
            </Button>
          ))}
        </div>
        <Composer {...props} />
        <Matches matches={matches} busy={busy} onToggleVote={props.onToggleVote} />
      </div>
      {voteFailed && <AlertLine className="shrink-0">{VOTE_FAILED_LINE}</AlertLine>}
      {props.sendError && <AlertLine className="shrink-0">{SEND_LINES[props.sendError]}</AlertLine>}
      <div className="flex shrink-0 items-center justify-end gap-2">
        {props.badgeHref && <PoweredByGitback href={props.badgeHref} className="mr-auto" />}
        {anyVoted ? (
          <>
            <Button type="submit" variant="outline" size="lg" className="h-10 px-4" disabled={!ready}>
              Send mine anyway
            </Button>
            <Button type="button" size="lg" className="h-10 px-4" disabled={busy || votePending} onClick={props.onDone}>
              Done
            </Button>
          </>
        ) : (
          <>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" className="h-10 px-4">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" className="h-10 px-4" disabled={!ready}>
              {props.sendError === "failed" ? "Try again" : "Send"}
            </Button>
          </>
        )}
      </div>
      <StepClose className="absolute top-4 right-2 size-8 text-muted-foreground sm:top-5 sm:right-3" />
    </form>
  );
}

function Matches({ matches, busy, onToggleVote }: Pick<WriteStepProps, "matches" | "busy" | "onToggleVote">) {
  const shown = matches.length > 0;
  return (
    <div
      aria-live="polite"
      className={cn(
        "grid shrink-0 transition-[grid-template-rows] duration-180 ease-out motion-reduce:transition-none",
        shown ? "grid-rows-[1fr]" : "-mt-3.5 grid-rows-[0fr]",
      )}
    >
      {shown && (
        <div className="min-h-0 min-w-0 overflow-hidden">
          <h3 className="mb-2 text-sm font-medium">Someone asked this already</h3>
          <ul aria-label="Posts like this" className="rounded-lg border border-input">
            {matches.map((match) => (
              <li key={match.id} className="flex h-10 items-center gap-3 border-t pr-1.5 pl-3 first:border-t-0">
                <span title={match.title} className="min-w-0 flex-1 truncate text-sm">
                  {match.title}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={match.voted ? "default" : "outline"}
                  aria-label={`${match.voted ? "Take back Vote on" : "Vote on"} ${match.title}, ${match.votes} ${match.votes === 1 ? "Vote" : "Votes"}`}
                  aria-pressed={match.voted}
                  aria-disabled={busy || match.votePending}
                  className="min-w-19 tabular-nums"
                  onClick={() => onToggleVote(match)}
                >
                  {match.voted ? "Voted" : "Vote"} {match.votes}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Composer(props: WriteStepProps) {
  const { image, onAttach, onRemoveImage, imageRefused, device, busy } = props;
  const [dragging, setDragging] = useState(false);
  const detailsBox = useRef<HTMLTextAreaElement>(null);
  const moveToDetails = (event: KeyboardEvent) => {
    const confirmsComposedWord = event.nativeEvent.isComposing || event.keyCode === KEY_CODE_TAKEN_BY_INPUT_METHOD;
    if (event.key !== "Enter" || confirmsComposedWord) return;
    event.preventDefault();
    detailsBox.current?.focus();
  };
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
      onPaste={paste}
      className="relative shrink-0 rounded-lg border border-input bg-transparent focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30"
    >
      <Input
        aria-label="Title"
        placeholder={props.placeholder}
        value={props.title}
        maxLength={MAX_TITLE_LENGTH}
        readOnly={busy}
        enterKeyHint="next"
        onChange={(event) => props.onTitle(event.target.value)}
        onKeyDown={moveToDetails}
        className="h-10 border-0 bg-transparent pt-3 pr-10 pb-1 pl-3 font-medium focus-visible:ring-0 md:text-base dark:bg-transparent"
      />
      {props.lookingForMatches && (
        <div role="status" aria-label="Looking for matches" className="absolute top-3.5 right-3 text-muted-foreground">
          <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
        </div>
      )}
      <Textarea
        ref={detailsBox}
        aria-label="Details, optional"
        placeholder="Details (optional)"
        value={props.details}
        maxLength={MAX_DETAILS_LENGTH}
        readOnly={busy}
        onChange={(event) => props.onDetails(event.target.value)}
        className="max-h-18 min-h-8 resize-none border-0 bg-transparent px-3 pt-1 pb-2 leading-5 focus-visible:ring-0 sm:min-h-18 dark:bg-transparent"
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
      <div className="flex items-center justify-between gap-3 pt-1 pr-3 pb-1.5 pl-1.5">
        <label className="relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium text-foreground/82.5 hover:text-foreground">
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
