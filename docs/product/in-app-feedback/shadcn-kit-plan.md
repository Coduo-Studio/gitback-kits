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
- **The publishable key is never written by the installer.** Sahil's rulings (2026-12-06): "base it on client's setup" and "you dont write. you show it at the end for the user to write". The installer reads the framework and, at the end, shows the Client the exact line to add:
  - Next: `NEXT_PUBLIC_GITBACK_KEY=<key>`
  - Vite, React Router, TanStack Start: `VITE_GITBACK_KEY=<key>`
  - Astro: `PUBLIC_GITBACK_KEY=<key>`
  - The items declare no `envVars`, so the CLI writes no env file.
- **The web lib carries a `localStorage` storage adapter**, because `@gitback/core` needs an async storage.
- **Stories match the Expo and SwiftUI kits:** matches, Votes, post, a bug report with a screenshot, the install id, `identify`, and the link to the posted item.

## Install flow (run by the install skill)

The shadcn CLI does the checks. A run on a Gitback worktree, with Gitback as the Client (2026-12-06), showed this. The kit adds four rules and nothing else:

1. Run `npx shadcn@latest info --json`. If `base` is `aria`, stop and say it isn't supported yet.
2. If `config` exists:
   1. Run `add <items> --dry-run` and show it to the Client.
   2. Run `add <items>` and answer No to every overwrite question. On Gitback that kept all 5 of its own primitives and created only the 3 kit files. `-y` does not answer those questions; a closed stdin aborts the add.
3. If `config` is null:
   1. Ask the Client first, because `init` overwrites components, CSS variables and fonts.
   2. On a yes, run `init --base ui-sdk --preset <name>`, then a separate `add`. If Tailwind or an alias is missing, shadcn's own preflight stops before writing anything and says what to install. The kit only passes that message on.
4. At the end, print the key line for the Client to add. The kit writes no env file.

Seen in the run: `add` also added the npm package `cn@^0.5.2` to `package.json`. It came from shadcn's base style, not from the kit. The installer should name it in its summary.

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
