import { CancelPill, ErrorLine, PrimaryPill } from "../Look/controls";
import { PoweredByGitback } from "../Look/PoweredByGitback";
import { Footer } from "../Look/Shell";
import { FAILURE_LINES, type Failure } from "../posts";

type WriteFooterProps = { failure: Failure | null; sending: boolean; canSend: boolean; closeLabel?: "Cancel" | "Done"; centerBadge?: boolean; onClose: () => void; onSend: () => void };

export function WriteFooter({ failure, sending, canSend, closeLabel = "Cancel", centerBadge = false, onClose, onSend }: WriteFooterProps) {
  return (
    <>
      {failure ? <ErrorLine>{FAILURE_LINES[failure]}</ErrorLine> : null}
      <Footer>
        <CancelPill label={closeLabel} disabled={sending} onPress={onClose} />
        <PrimaryPill label="Send" busyLabel={sending ? "Sending" : undefined} disabled={!canSend} onPress={onSend} />
      </Footer>
      <PoweredByGitback href="https://gitback.us/?ref=acme/app" centered={centerBadge} />
    </>
  );
}
