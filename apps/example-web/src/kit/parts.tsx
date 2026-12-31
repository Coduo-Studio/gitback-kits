import { useEffect, useState, type ReactNode } from "react";
import { CircleAlertIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogTitle } from "@/components/ui/dialog";
import type { GitbackKitClient } from "./client";

export const SEND_FAILED_LINE = "Couldn't send. Try again.";
export const CHECK_EMAIL_LINE = "Check your email address.";

export function DoneStep({
  icon,
  title,
  line,
  onDone,
}: {
  icon: ReactNode;
  title: string;
  line?: string;
  onDone: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-4 px-3 pt-5 pb-2 text-center">
      <div className="flex size-11 items-center justify-center rounded-full bg-muted [&_svg]:size-5" aria-hidden>
        {icon}
      </div>
      <div className="flex flex-col gap-1.5">
        <DialogTitle className="text-lg leading-6 font-semibold">{title}</DialogTitle>
        {line && <p className="text-sm text-muted-foreground">{line}</p>}
      </div>
      <Button type="button" size="lg" className="h-10 px-4" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}

export function StepClose({ className = "absolute top-2 right-2" }: { className?: string }) {
  return (
    <DialogClose asChild>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Close" className={className}>
        <XIcon />
      </Button>
    </DialogClose>
  );
}

export function AlertLine({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div role="alert" className={`flex items-center gap-2 text-sm text-destructive ${className}`}>
      <CircleAlertIcon className="size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

const GITBACK_MARK =
  "M13.79 53.643c0 20.078 14.771 36.355 34.85 36.355v-72.71c-20.079 0-34.85 16.277-34.85 36.355m72.458-3.51H53.654V17.539c18.001 0 32.594 14.593 32.594 32.594m-32.574 9.401a2.507 2.507 0 0 1 2.507-2.507h27.44a2.507 2.507 0 0 1 2.508 2.507v28.582a2.507 2.507 0 0 1-2.955 2.467L70.349 88.26a2.5 2.5 0 0 0-.894 0l-12.826 2.323a2.507 2.507 0 0 1-2.954-2.467z";

const badgeHrefs = new WeakMap<GitbackKitClient, Promise<string | null>>();

function badgeHrefOf(client: GitbackKitClient): Promise<string | null> {
  const cached = badgeHrefs.get(client);
  if (cached) return cached;
  const href = client.badgeHref().then(
    (answer) => (typeof answer === "string" && answer.startsWith("https://") ? answer : null),
    () => {
      badgeHrefs.delete(client);
      return null;
    },
  );
  badgeHrefs.set(client, href);
  return href;
}

export function useBadgeHref(client: GitbackKitClient): string | null {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    void badgeHrefOf(client).then((answer) => {
      if (current) setHref(answer);
    });
    return () => {
      current = false;
    };
  }, [client]);
  return href;
}

export function PoweredByGitback({ href, className }: { href: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label="Powered by Gitback.us"
      className={`inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground ${className ?? ""}`}
    >
      Powered by
      <svg viewBox="10 14 82 80" aria-hidden className="size-3.5 text-foreground">
        <path fill="currentColor" d={GITBACK_MARK} />
      </svg>
      <span className="font-semibold text-foreground">Gitback.us</span>
    </a>
  );
}
