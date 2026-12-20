# Gitback kits

In-app feedback kits for [Gitback](https://gitback.us). An app calls Gitback's public `/v1` API with a Board's publishable key; the Gitback App bot writes each post to the Client's GitHub repo.

| Path | What |
|---|---|
| `packages/core` | `@gitback/core`: a typed client for `/v1`, the install id, `identify(userId)`. Types come from `spec/openapi.json`. Tests: vitest and msw. |
| `packages/expo` | `@gitback/expo`: Feedback and Report a bug sheets for Expo apps. Tests: jest-expo and @testing-library/react-native. |
| `apps/example` | An Expo app that uses `@gitback/expo`, for the simulator and staging run. |
| `apps/example-web` | A Vite, React and shadcn app with the web Feedback & Bugs and Support dialogs. Tests: vitest in jsdom and @testing-library/react. |

## Launch status

Pre-launch. No kit is published to npm and no app ships one. The repo stays private until the Expo kit passes against `staging.gitback.us`.

## Rules

- **The contract is `packages/core/spec/openapi.json`**, a pinned copy of `api-docs/openapi.json` from `sahildave/gitback`. Never edit it by hand; re-copy it and update the pin.
- **Dependencies live on `main`.** AFK lanes cannot install packages. If an import is missing, stop and say so.
- **Expo is SDK 58.** APIs change every SDK: read https://docs.expo.dev/versions/v58.0.0/ before using one. Run apps with the Expo CLI; `ios/` and `android/` are generated.
- **No code comments.** `scripts/no-comments` fails on any new one. Put the fact in a name, a constant, a test or `docs/adr/`.
- **Lessons** (a lint rule that keeps a fixed review finding fixed) go in `eslint.lessons.mjs`, one rule per lesson built with `lesson(selector, message)`, with a red and a green fixture in `scripts/eslint.lessons.test.mjs`. Every `eslint-disable` carries `-- <why>`.
- Gitback's words: Board, Module, Client, End User, Vote (see `CONTEXT.md` in `sahildave/gitback`).

## Commands

```bash
pnpm install
pnpm run check
pnpm --filter gitback-kits-example ios
```
