# gitback-shadcn kit plan

Agreed with Fable on 2026-12-06 after one round. Checked against shadcn CLI 4.24.1 and `@ui-sdk/react` 0.1.0-beta.24.

## Owner's rulings

- The first web kit is for shadcn and is called gitback-shadcn.
- It installs through the shadcn CLI. In an existing shadcn project it uses the project's own framework and base, and adds only what is missing.
- An app with no shadcn starts on `--base ui-sdk`.

## What ships

- **Two registry items, `feedback-sheet` and `bug-report-sheet`.** The client lib file sits in each item's `files`. When both are added, the second copy is identical, so the CLI skips it.
- **The dependencies follow the Client's base.** Each item lists `registryDependencies: ["sheet", "button", "textarea", "label"]`, and the CLI installs them in the project's own base. A dry-run proved this on base-nova, radix-nova, ui-sdk-nova, aria-nova and legacy new-york.
- **The CLI rewrites imports to the project's own `ui` alias.** A dry-run turned `@/components/ui/sheet` into `@/shared/ui/sheet`.
- **One source serves base, radix and ui-sdk.**
  - The sheet is controlled by `open` and `onOpenChange`.
  - The Client's own button opens it, so there is no `asChild` or `render`.
  - There is no toast; success shows inside the sheet.
- **Aria is not supported in v1.**
  - Aria's `Sheet` is the overlay itself, opened with `isOpen` (shadcn `bases/aria/ui/sheet.tsx:64`).
  - Aria's Button uses `isDisabled`.
  - The installer stops on `base: "aria"` and says it's not supported yet. Per-base items wait for an Aria Client.
- **The publishable key goes in an env var named for the Client's framework**, and the installer writes the real value into the app's env file. Sahil's ruling (2026-12-06): "base it on client's setup, and give it to client anyways".
  - Next uses `NEXT_PUBLIC_GITBACK_KEY`.
  - Vite and React Router use `VITE_GITBACK_KEY`.
  - Astro uses `PUBLIC_GITBACK_KEY`.
  - TanStack Start uses `VITE_GITBACK_KEY`.
  - The installer writes the one line the client factory needs to read it. The key is publishable, so writing it is safe.
- **The web lib carries a `localStorage` storage adapter**, because `@gitback/core` needs an async storage.
- **Stories match the Expo and SwiftUI kits:** matches, Votes, post, a bug report with a screenshot, the install id, `identify`, and the link to the posted item.

## Install flow (run by the install skill)

1. Run `npx shadcn@latest info --json`.
2. If `config` exists and `base` is base, radix or ui-sdk:
   1. Run `add <item-url> --dry-run` and show it to the Client.
   2. Run `add <item-url>` without `--overwrite`. Interactive `add` prompts per existing file and defaults to No.
3. If `config` is null:
   1. Check the app has Tailwind, an import alias and a clean git tree. If it doesn't, stop and say what's missing. `init` fails without Tailwind or an alias (`preflight-init.ts:113-143`).
   2. Tell the Client what `init` changes. It is not additive: it writes components with `overwrite: true`, overwrites CSS variables and can edit the Next layout for fonts.
   3. On a yes, run `init --base ui-sdk --preset <name>`. Pass `--preset` every time, because `-y` alone still stops at the preset prompt.
   4. Run a separate `add`. Never pass the kit URL to `init`, which overwrites.
4. If `base` is `aria`, stop: it is not supported yet.
5. If there is no app at all, there is no install path. A feedback kit needs an app.

## Proof

- CI makes three scratch projects (base, radix and ui-sdk). In each it runs `add` with the kit, then `tsc` and a build.
- Gitback's own app (`base-rhea`, Tailwind v4) is a fourth check at no extra cost.

## Order

1. The /v1 fix pass on gitback#745 adds the user id and the item link.
2. `@gitback/core` is built and published to npm. It is `private: true`, at `0.0.0`, with `main` set to `src/index.ts`. The Expo kit needs this publish too.
3. Then the gitback-shadcn epic.

## Decided by Sahil (2026-12-06)

- **Registry:** gitback-kits becomes public when Gitback as a whole goes public. Items are then addressed as `Coduo-Studio/gitback-kits/<item>`, with no hosting and no `@gitback` namespace. Until then, only accounts with repo access can install (the CLI uses `GH_TOKEN` or `gh` auth on a private repo), which is enough for CI and the staging run.

## Not checked yet

- No real `init` was run. Its overwrite behaviour is read from source.
- No `tsc` of a block against any base.
- Tailwind v3 and monorepo targets.
- Whether `/r/*.json` is reachable on the deployed Worker past the `[owner]` route.
