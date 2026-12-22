# Gitback web example

Feedback & Bugs and Support as two plain shadcn dialogs. Without a key they run against an in-memory fake client; with one they call the real Gitback API.

## Run it

```bash
pnpm install
pnpm --filter gitback-kits-example-web dev
pnpm --filter gitback-kits-example-web test
```

Open the page, press **Feedback & Bugs** or **Support**, and pick the **Next answer** (sent, held, dropped, failed) to see each screen. Text that mentions export, CSV or spreadsheet finds two matches to Vote on.

To run it against your own Board, give it the Board's publishable key. The **Next answer** control goes away and every send is real:

```bash
VITE_GITBACK_KEY=<your publishable key> pnpm --filter gitback-kits-example-web dev
```

## Copy into your app

- `src/kit/` except `fake-client.ts` and the tests.
- `packages/core`, which the kit imports as `@gitback/core`. It is not on npm yet.
- Your own shadcn `dialog`, `button`, `textarea` and `input` from `src/components/ui/`.

Render `<FeedbackDialog open onOpenChange client appVersion os email? />` and `<SupportDialog open onOpenChange client email? />`. The reply email is remembered in `localStorage` under `gitback.replyEmail`; `email` fills it when nothing is stored.

## Give the dialogs the real client

```tsx
import { createGitbackClient } from "@gitback/core";
import { createGitbackKitClient, FeedbackDialog, localStorageGitbackStorage, SupportDialog } from "./kit";

const gitback = createGitbackClient({ key: import.meta.env.VITE_GITBACK_KEY, storage: localStorageGitbackStorage });
const client = createGitbackKitClient(gitback);

<FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} client={client} appVersion="1.4.2" os="macOS 27.2" />
<SupportDialog open={supportOpen} onOpenChange={setSupportOpen} client={client} />
```

Make both once, outside your components. `localStorageGitbackStorage` keeps the install id across reloads. After sign-in, call `gitback.identify(userId)` to send your own user id with each post, Vote and Support message.

Support works only on a claimed Board of a private repo with Support on. Anywhere else `sendToSupport` answers `failed` with the reason `support-off`, so leave the Support button out.

## The client

`GitbackKitClient` in `src/kit/client.ts` has five operations:

- `findMatches(text)` gets at most 500 characters and returns items someone asked already, each with `id`, `title` and its Vote count. Return `[]` for none.
- `vote(id)` and `removeVote(id)` answer the item's new Vote count. The dialog counts the Vote at once, shows your number when it arrives, and takes the Vote back with one line if the promise rejects.
- `post({ type, text, email?, image?, appVersion?, os? })` answers `{ kind: "written", url? }`, `{ kind: "held" }`, `{ kind: "dropped" }` or `{ kind: "failed", reason? }`. `appVersion` and `os` come only with a bug; the real client cuts them to the 50 and 100 characters the API takes. A rejected promise counts as failed.
- `sendToSupport({ message, email })` answers `{ kind: "sent" }` or `{ kind: "failed", reason? }`.

Both dialogs check the email with `isEmail` from `@gitback/core` before they send. The dialogs show one line for every failure. `reason` is for your own code: `unauthorized` is a wrong key, `capped` is the limit, `support-off` is Support turned off; the rest are `GitbackErrorKind` in `@gitback/core`.
