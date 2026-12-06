# SwiftUI kit plan: GitbackKit for iOS and Mac apps

**Status:** agreed with Fable (three rounds, 2026-12-06), ready for `/coduo-epic`. Not filed.
**Owner approval for Fable:** Sahil, 2026-12-06: "can we already plan and work on swiftui kit? PLan with it Fable."

## Goal

A Swift package that lets an iOS or Mac app send feedback, bugs and Votes to a Gitback Board through `/v1`. It mirrors the Expo kit (`packages/expo` on PR #5) story for story, against the same pinned spec.

## Decisions (agreed)

| Topic | Decision | Why |
|---|---|---|
| Where | In this repo. A root `Package.swift` with targets at `packages/swift/Sources/GitbackKit` and `packages/swift/Tests/GitbackKitTests`. | SwiftPM needs the manifest at the repo root. One pinned spec, one feature map, one set of journey IDs. Repo is ~0.7 MB on GitHub; no tags exist, so no clash with npm versions. |
| Spec to Swift | Hand-written client, zero dependencies. | Six operations, nine small schemas. swift-openapi-generator would add runtime packages to every Client app. Zero dependencies also means lanes need no network. |
| Drift guard | One Swift test reads `packages/core/spec/openapi.json` and checks each operation's method, path and documented error statuses against the kit's error-kind table, and that each request's sent fields satisfy `required ⊆ sent ⊆ properties` (JSON and multipart alike). | On a re-pin TypeScript fails typecheck through `satisfies` (`packages/core/src/index.ts:27-34`); Swift would otherwise stay green. |
| Platforms | iOS 17 and macOS 14, one package. | Sahil's first example was a SwiftUI Mac app. `swift test` builds for the macOS host, so macOS is what keeps the views compiled. |
| Install id | Random UUID in `UserDefaults` behind a two-method storage protocol; tests use an in-memory store. | Not a secret; minted ids are already an accepted risk (discussion.md line 119). Keychain adds signing trouble on macOS for no gain. |
| `identify` and the item link | The kit ships `identify(userId)`, sending the user id on post and Vote requests, and the "Posted" state shows the Board link when the response carries it (absent for held or dropped posts). | Sahil's ruling 2026-12-06 (via the chief of staff): `/v1` adds both in orch-745b's fix pass after gitback#751. |
| Look | Standard SwiftUI controls. No theme type: the sheets take tint and font from the app's environment. | "SwiftUI uses core SwiftUI" (discussion.md line 19). React Native needed a theme object; SwiftUI already has one. |
| Entry points | A `.gitback(key:)` modifier at the app root, `FeedbackButton`, `BugReportButton`, and an environment action for the Client's own button. | Same surface as Expo (`packages/expo/src/index.ts`). |
| Screenshot | Taken of the app's own window before the sheet opens, removable. iOS: `UIGraphicsImageRenderer` with `drawHierarchy`. macOS: `cacheDisplay(in:to:)` of the key window's content view. No Screen Recording permission. | Mac fidelity (materials, Metal content, title bar) is unproven until the device run in T3. |
| Transport in tests | An injected closure `(URLRequest) async throws -> (Data, HTTPURLResponse)` and a Swift fake Board (twin of `packages/core/test/fake-board.ts`). | `URLProtocol` stubs are shared static state under parallel Swift Testing. |
| Out of v1 | Roadmap screen (the client keeps the `roadmap` call), Mac Help-menu entry (needs a focused scene value; the README says "not in v1"), Vote signing, offline drafts, localization beyond English, visionOS, watchOS, tvOS. | Expo parity is the bar. |

## Testing (agreed)

- Swift Testing, `@Test("POST-01 …")`: test names start with the same journey IDs as `docs/feature-map.md` (POST-01, POST-03, KEY-01, PRIV-01, MATCH-01, VOTE-01, BUG-01, KIT-01, KIT-02). Same-named tests, not a shared replay.
- Sheet logic lives in `@Observable` models tested directly; views stay thin; no ViewInspector.
- Staging: the client journeys run over HTTP when `GITBACK_BASE_URL` and `GITBACK_KEY` are set, as `pnpm --filter @gitback/core journeys --target staging` does. BUG-01 on staging is the only proof the hand-written multipart body is right, so it is required.
- KIT-03 (the sheets take the app's look) becomes a `device:` row: tint and font reaching the sheet.
- `scripts/feature-map.test.mjs`: scan `packages/swift/Tests/**/*.swift` for `@Test("ID …")` and add explicit Swift `test:` proofs to each row. Without explicit proofs a row passes on its TypeScript test alone (`coverageGaps`, line 39).
- Gate, in both `defaultChecks` and `baselineChecks`: `swift test`, and a compile-only iOS build so `#if canImport(UIKit)` code is checked:
  `xcodebuild build -scheme <scheme> -destination 'generic/platform=iOS' -derivedDataPath "$PWD/.build/xcode-ios" CODE_SIGNING_ALLOWED=NO`
  Confirm the scheme name with `xcodebuild -list` once `Package.swift` exists.
- Device run (T3, orchestrator step, never a check): `apps/example-swift` on an iOS simulator through `agent-device`, and on the Mac through Atlas, against `staging.gitback.us`.

## Order

| Step | Who | What | Depends on |
|---|---|---|---|
| Start condition | epic #1 follow-up | PR #5 merged; `/v1` spec re-pinned on `main` with `userId` and the item link; core regenerated; `pnpm run check` green. | gitback#751, orch-745b's fix pass, kits#4 |
| T0 | orchestrator, by hand on `main` | Root `Package.swift` (iOS 17, macOS 14, one library, one test target), one placeholder source and one passing test, `.build/` and `.swiftpm/` in `.gitignore`, `apps/example-swift/project.yml` (XcodeGen; generated `.xcodeproj` ignored) with a one-file app, the `packages/swift` row in `AGENTS.md`, and both checks run once by hand, then added to `.afk-setup/config.yaml`. | Start condition |
| T1 | lane | Headless `GitbackClient`: six operations, named failures, install id, `identify`, transport closure, fake Board, journey tests, drift test, Swift scanning in `feature-map.test.mjs`, feature-map Swift proofs. | T0 |
| T2 | lane | Models, Feedback sheet, Report a bug sheet, buttons, modifier, environment action, screenshot on both platforms, real content for `apps/example-swift`. Criterion: the example app builds for iOS and macOS. | T1 |
| T3 | human-accepted | Staging journeys, the iOS run through agent-device, the Mac run through Atlas. Settles the Mac screenshot and tint in sheets. | T2, gitback#751 |

T0 is not a lane task: the runner protects `.afk-setup/` and `AGENTS.md` (`coduo-afk/scripts/lib.mjs:760-783`), and `baselineChecks` would be red without a manifest and one test. Lanes may edit `Package.swift` and `project.yml` later; the runner does not protect them.

The epic can be filed now. Until the fix pass lands, T1's criteria name behaviours ("sends the user id on post and Vote requests", "shows the link when present"), not field names.

## Decided by Sahil (2026-12-06)

1. **Package URL.** The Swift package stays in `gitback-kits`. No `gitback-swift` repo.
2. **iOS reinstall gives a new install id.** Accepted. The install id stays in `UserDefaults`; no Keychain.

## Debate record

Fable read the brief, re-checked every cited file, and challenged in three rounds. Where it landed:

| Point | Where it landed |
|---|---|
| Lives in gitback-kits, root `Package.swift` | agreed |
| Hand-written client, zero dependencies | agreed |
| Drift test: method, path, statuses | agreed |
| Drift test: "encoded keys equal properties" | Claude conceded (multipart, optional fields); now a subset check |
| Keychain for the install id | Claude conceded; `UserDefaults` |
| Theme struct (accent, font, radius) | Claude conceded; environment only; KIT-03 is a `device:` row |
| `URLProtocol` stub | Claude conceded; injected transport closure |
| Gate is `swift test` only | Claude conceded; iOS compile check added |
| Mac Help-menu entry | agreed: out of v1 |
| Ask `/v1` for `userId` | Fable objected (no column, nothing reads it); superseded by Sahil's ruling that `/v1` adds it |
| Lanes cannot write `Package.swift` | Fable conceded after the runner source showed only JS manifests are protected; T0 stands for other reasons |
| Re-pin inside T0 | Claude conceded; the re-pin is the start condition, done in epic #1's follow-up |
| Three tasks after T0 | agreed |
