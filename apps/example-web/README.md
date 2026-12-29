# Gitback web example

Feedback & Bugs and Support as two plain shadcn dialogs. Without a key they run against an in-memory fake client; with one they call the real Gitback API.

## Run it

```bash
pnpm install
pnpm --filter gitback-kits-example-web dev
pnpm --filter gitback-kits-example-web test
```

Open the page, press **Feedback & Bugs** or **Support**, and pick the **Next answer** (sent, held, dropped, failed) to see each screen. A feature request whose title mentions export, CSV, spreadsheet, download or share finds three matches to Vote on while you type.

To run it against your own Board, give it the Board's publishable key. The **Next answer** control goes away and every send is real:

```bash
VITE_GITBACK_KEY=<your publishable key> pnpm --filter gitback-kits-example-web dev
```

`VITE_GITBACK_BASE_URL` sends to another server, such as `https://staging.gitback.us`. The example passes it to `createGitbackClient` as `baseUrl`. Without it, requests go to `https://gitback.us`. It does nothing without a key.

## Browser tests

Playwright walks both dialogs in Chromium. Install Chromium once, then run everything or one part:

```bash
pnpm --filter gitback-kits-example-web exec playwright install chromium
pnpm --filter gitback-kits-example-web test:browser
pnpm --filter gitback-kits-example-web test:browser --project=wide-dark --project=wide-light --project=phone
pnpm --filter gitback-kits-example-web test:browser --project=staging
```

- **Sample data** (`browser-tests/feedback.spec.ts`, `support.spec.ts`) runs at three sizes: wide dark, wide light and phone. It uses the fake client, except the spinner test, which opens the staging example and holds its requests in the browser.
- **Staging** (`browser-tests/staging.spec.ts`) runs at the wide dark size against `https://staging.gitback.us`, with the private test Board's publishable key in `GITBACK_STAGING_KEY`. Without it these tests are skipped. In CI it is the repository secret `GITBACK_STAGING_KEY`; on your machine, `node scripts/staging-key.mjs mint Coduo-Studio/priv-claimed` in a `sahildave/gitback` checkout prints it, under `infisical run --env staging`. Each run writes three real posts to that private test Board, with titles that start with "Browser test". The API refuses new posts while 50 held ones wait for the Client, so approve or delete them now and then.

Playwright starts both dev servers itself, on ports 5173 and 5174. On your machine it reuses a server already on 5173, so stop one that runs with a key first.

The pictures are in `apps/example-web/test-results/pictures`, named by state and size, such as `feedback-voted-phone.png`. Each run replaces them. A failed test leaves its trace and a picture in `test-results`. Nothing compares the pictures, so look at them.

`.github/workflows/web-dialogs.yml` runs all of it on every PR that changes the app, and a failed staging test fails the run. Get its pictures with `gh run download <run-id> -n pictures`.

## Copy into your app

- `src/kit/` except `fake-client.ts`, `jsdom-form-request.ts` and the tests.
- `packages/core/src` without its tests, into the kit's folder as `gitback-core/`. It is not on npm yet. Change each `@gitback/core` import in the kit to a relative import of `./gitback-core/index.ts`.
- Add `openapi-fetch` (0.17.0), which the copied core imports, and `lucide-react`.
- Your own shadcn `dialog`, `button`, `textarea` and `input` from `src/components/ui/`, and `cn`.

Core ends its own imports in `.ts`, which compiles only with `allowImportingTsExtensions`. If your `tsconfig.json` does not set it, drop the endings in the copy.

To test the dialogs with the real client under jsdom, copy `jsdom-form-request.ts` with your tests and stub `Request` with it, as `gitback-client.test.tsx` does: Node's `Request` refuses jsdom's `FormData`, so a post with an image fails without it.

Render `<FeedbackDialog open onOpenChange client appVersion os email? />` and `<SupportDialog open onOpenChange client email? />`. Both dialogs remember the last reply email in `localStorage` under `gitback.replyEmail`, and each fills its email field with it. `email` fills the field when nothing is stored, including an `email` that arrives after the dialog opens, until the End User edits the field.

## Feedback & Bugs

The End User writes a title, then details and an image if they like. Send needs the title only. The title takes `MAX_TITLE_LENGTH` (200) characters and the details 4,798, so a bug's title, blank line and details fit `MAX_POST_LENGTH` (5,000). Switching type keeps everything typed.

For a feature request the dialog searches for matches while the End User types: from 3 characters, 300 ms after the last key. It shows at most three, under "Someone asked this already", each with a Vote button. When the search finds nothing or fails, nothing shows. While a shown match is voted, the buttons are **Send mine anyway** and **Done**; Done closes without posting.

After a post is sent or held, the dialog shows its title and "Email for replies". Sent also has View post when the answer carries a `url`. Save saves the address for that post and remembers it; Stop emails takes it off the post, and the address stays remembered for the next one. Done saves an address the End User edited, but never one that was only filled in. Escape closes without saving.

Both dialogs stay inside the part of the page that the on-screen keyboard leaves visible, and their bodies scroll. While a post or Support message is sending, neither dialog closes: Escape, Close and Cancel wait for the answer, so the draft is never lost.

## Give the dialogs the real client

```tsx
import { createGitbackClient } from "@gitback/core";
import { createGitbackKitClient, FeedbackDialog, localStorageGitbackStorage, SupportDialog } from "./kit";

const gitback = createGitbackClient({ key: import.meta.env.VITE_GITBACK_KEY, storage: localStorageGitbackStorage });
const client = createGitbackKitClient(gitback);

<FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} client={client} appVersion="1.4.2" os="macOS 27.2" />
<SupportDialog open={supportOpen} onOpenChange={setSupportOpen} client={client} />
```

Make both once, outside your components. `localStorageGitbackStorage` keeps the install id across reloads. When the browser refuses `localStorage`, it keeps the id in memory until the page reloads, so sending still works. After sign-in, call `gitback.identify(userId)` to send your own user id with each post, Vote and Support message. At sign-out, call `signOutOfGitback(gitback)`: it stops sending the user id and forgets the remembered reply email, so the next person on the device posts as nobody until they sign in.

Support works only on a claimed Board of a private repo with Support on. Anywhere else `sendToSupport` answers `failed` with the reason `support-off`, so leave the Support button out.

## The client

`GitbackKitClient` in `src/kit/client.ts` has seven operations:

- `findMatches(title)` gets the trimmed title while the End User types a feature request and returns items someone asked already, best first, each with `id`, `title` and its Vote count. The dialog shows the first three. Return `[]` for none. A rejected promise counts as none.
- `vote(id)` and `removeVote(id)` answer the item's new Vote count. The dialog counts the Vote at once, shows your number when it arrives, and takes the Vote back with one line if the promise rejects.
- `post({ type, title, details?, image?, appVersion?, os? })` answers `{ kind: "written", id, url? }`, `{ kind: "held", id }`, `{ kind: "dropped" }` or `{ kind: "failed", reason? }`. The real client sends a feature request or feedback as `title` and `body`, and a bug as one text: the title, a blank line and the details. `appVersion` and `os` come only with a bug; the real client cuts them to the 50 and 100 characters the API takes. A rejected promise counts as failed.
- `saveEmail({ postId, email })` saves the address that gets the replies to a sent or held post, and answers `{ kind: "saved" }` or `{ kind: "failed", reason? }`. `postId` is the `id` that `post` answered.
- `stopEmails(postId)` takes the address off the post, and answers `{ kind: "stopped" }` or `{ kind: "failed", reason? }`. A rejected promise from either counts as failed.
- `sendToSupport({ message, email })` answers `{ kind: "sent", mailed }` or `{ kind: "failed", reason? }`. `mailed: false` means the thread is open but the mail with its link did not go out; the dialog then adds "We couldn’t email you a confirmation." to its sent screen.

Both dialogs check the email with `isEmail` from `@gitback/core` before they send it. The dialogs show one line for every failure. `reason` is for your own code, and the real client's `findMatches`, `vote` and `removeVote` reject with a `GitbackKitError` that carries it: `unauthorized` is a wrong key, `capped` is the limit, `support-off` is Support turned off; the rest are `GitbackErrorKind` in `@gitback/core`.
