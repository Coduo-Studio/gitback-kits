import { useState } from "react";
import { createGitbackClient } from "@gitback/core";
import { Button } from "@/components/ui/button";
import { createGitbackKitClient, FeedbackDialog, localStorageGitbackStorage, SupportDialog, type GitbackKitClient } from "./kit/index.ts";
import { createFakeClient, NEXT_ANSWERS, type FakeClient, type NextAnswer } from "./kit/fake-client.ts";

const EXAMPLE_APP_VERSION = "1.4.2";
const EXAMPLE_OS = "macOS 27.2";

type AppProps = { gitbackKey?: string; gitbackBaseUrl?: string };

function exampleClient({ gitbackKey, gitbackBaseUrl }: AppProps): { client: GitbackKitClient; fake?: FakeClient } {
  if (gitbackKey) {
    const gitback = createGitbackClient({ key: gitbackKey, baseUrl: gitbackBaseUrl || undefined, storage: localStorageGitbackStorage });
    return { client: createGitbackKitClient(gitback) };
  }
  const fake = createFakeClient();
  return { client: fake, fake };
}

export function App(props: AppProps) {
  const [{ client, fake }] = useState(() => exampleClient(props));
  const [openDialog, setOpenDialog] = useState<"feedback" | "support" | null>(null);
  const openChange = (dialog: "feedback" | "support") => (open: boolean) => setOpenDialog(open ? dialog : null);
  return (
    <main className="flex min-h-svh flex-col gap-6 bg-background p-8 text-foreground">
      <h1 className="text-2xl font-semibold">Gitback kit example</h1>
      <div className="flex gap-2">
        <Button onClick={() => setOpenDialog("feedback")}>Feedback &amp; Bugs</Button>
        <Button variant="outline" onClick={() => setOpenDialog("support")}>
          Support
        </Button>
      </div>
      {fake && <NextAnswerControl fake={fake} />}
      <FeedbackDialog
        open={openDialog === "feedback"}
        onOpenChange={openChange("feedback")}
        client={client}
        appVersion={EXAMPLE_APP_VERSION}
        os={EXAMPLE_OS}
      />
      <SupportDialog open={openDialog === "support"} onOpenChange={openChange("support")} client={client} />
    </main>
  );
}

function NextAnswerControl({ fake }: { fake: FakeClient }) {
  const [nextAnswer, setNextAnswer] = useState<NextAnswer>(fake.nextAnswer);
  const chooseAnswer = (answer: NextAnswer) => {
    fake.nextAnswer = answer;
    setNextAnswer(answer);
  };
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor="next-answer">Next answer</label>
      <select
        id="next-answer"
        value={nextAnswer}
        onChange={(event) => chooseAnswer(event.target.value as NextAnswer)}
        className="h-8 rounded-lg border border-input bg-background px-2"
      >
        {NEXT_ANSWERS.map((answer) => (
          <option key={answer} value={answer}>
            {answer}
          </option>
        ))}
      </select>
    </div>
  );
}
