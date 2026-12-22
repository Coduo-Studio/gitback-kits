# Gitback web example

Feedback & Bugs and Support as two plain shadcn dialogs, run against an in-memory fake client: no key, no network.

## Run it

```bash
pnpm install
pnpm --filter gitback-kits-example-web dev
pnpm --filter gitback-kits-example-web test
```

Open the page, press **Feedback & Bugs** or **Support**, and pick the **Next answer** (sent, held, dropped, failed) to see each screen. Text that mentions export, CSV or spreadsheet finds two matches to Vote on.

## Copy into your app

- `src/kit/` except `fake-client.ts` and the tests.
- `@gitback/core`, which `src/kit/storage.ts` takes its storage type from. It is not on npm yet.
- Your own shadcn `dialog`, `button`, `textarea` and `input` from `src/components/ui/`.

Render `<FeedbackDialog open onOpenChange client appVersion os email? />` and `<SupportDialog open onOpenChange client email? />`. The reply email is remembered in `localStorage` under `gitback.replyEmail`; `email` fills it when nothing is stored.

## The client

`GitbackKitClient` in `src/kit/client.ts` has five operations:

- `findMatches(text)` gets at most 500 characters and returns items someone asked already, each with `id`, `title` and its Vote count. Return `[]` for none.
- `vote(id)` and `removeVote(id)`. The dialog counts the Vote at once and takes it back with one line if the promise rejects.
- `post({ type, text, email?, image?, appVersion?, os? })` answers `{ kind: "written", url }`, `{ kind: "held" }`, `{ kind: "dropped" }` or `{ kind: "failed" }`. `appVersion` and `os` come only with a bug. A rejected promise counts as failed.
- `sendToSupport({ message, email })` answers `{ kind: "sent" }` or `{ kind: "failed" }`.

Back it with `createGitbackClient` from `@gitback/core`, passing `localStorageGitbackStorage` so the install id survives a reload. At this branch that client does not cover Support messages, a reply email, or an image on a Feature or Feedback, so your own backend must handle those.
