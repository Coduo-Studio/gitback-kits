import type { ReactNode } from "react";
import { CircleAlertIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogTitle } from "@/components/ui/dialog";

export const SEND_FAILED_LINE = "Couldn't send. Try again.";
export const CHECK_EMAIL_LINE = "Check your email address.";

export function DoneStep({
  icon,
  title,
  line,
  postUrl,
  onDone,
}: {
  icon: ReactNode;
  title: string;
  line?: string;
  postUrl?: string;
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
      <div className="flex gap-2">
        {postUrl && (
          <Button asChild variant="outline" size="lg" className="h-10 px-4">
            <a href={postUrl} target="_blank" rel="noreferrer">
              View post
            </a>
          </Button>
        )}
        <Button type="button" size="lg" className="h-10 px-4" onClick={onDone}>
          Done
        </Button>
      </div>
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
