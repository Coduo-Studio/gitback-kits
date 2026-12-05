# Feature map

One row per user journey and the proof that it works. The AFK verifier reads this file to run journey proofs.

A proof is one of:

- `test:` a test file and the exact name of a test in it, run by `pnpm run check`. Several are joined with `;`.
- `snapshot:` a stored snapshot and the test that compares against it.
- `device:` a step only a simulator or phone can show, and why it cannot run headless.
- `planned:` the ticket that brings the proof. The coverage test skips a planned row.

`scripts/feature-map.test.mjs` runs inside `pnpm run check` and fails when:

- an ID that is not `planned` has no test whose name starts with it;
- a `test:` proof names a file or test name that does not exist;
- a test name starts with an ID (`POST-01 …`) this table lacks.

`pnpm --filter @gitback/core journeys --target staging` runs the rows marked "staging" in the Journey files column over HTTP against `GITBACK_BASE_URL` with `GITBACK_KEY`. The other core rows run on the msw fake Board only: sahildave/gitback#751 proves them on the server, since one staging key and one Board cannot rotate a key, prove an unpublished Board, or spend the post cap without blocking the steps after it.

| ID | Journey | Proof | Journey files |
| --- | --- | --- | --- |
| POST-01 | I post feedback and it is saved with my install id | test: `packages/core/src/journeys.test.ts` › `POST-01 I post feedback and it is saved with my install id`; test: `packages/expo/src/__tests__/feedback-sheet.test.tsx` › `POST-01 I post feedback and see the new item`; test: `packages/expo/src/__tests__/feedback-sheet.test.tsx` › `POST-01 posting on a Board that is no longer claimed shows the Board isn't available line, keeps the text and the matches`; test: `packages/expo/src/__tests__/feedback-sheet.test.tsx` › `POST-01 posting when Gitback answers with an error it does not document shows the server line and keeps the text` | `packages/core/src/journeys.test.ts`, staging; `packages/expo/src/__tests__/feedback-sheet.test.tsx`, fake core client |
| POST-03 | posting past the cap gets capped | test: `packages/core/src/journeys.test.ts` › `POST-03 posting past the cap gets capped` | `packages/core/src/journeys.test.ts`, msw only: proved on the server by sahildave/gitback#751 |
| KEY-01 | a rotated key is refused | test: `packages/core/src/journeys.test.ts` › `KEY-01 a rotated key is refused` | `packages/core/src/journeys.test.ts`, msw only: proved on the server by sahildave/gitback#751 |
| PRIV-01 | on an unpublished Board I can post but cannot see matches, Vote or read the Roadmap | test: `packages/core/src/journeys.test.ts` › `PRIV-01 on an unpublished Board I can post but cannot see matches, Vote or read the Roadmap`; test: `packages/expo/src/__tests__/feedback-sheet.test.tsx` › `PRIV-01 on a posts-only Board I see no matches and no Vote control, and can still post`; test: `packages/expo/src/__tests__/feedback-sheet.test.tsx` › `PRIV-01 a Vote refused because the Board is not published switches the sheet to posts-only, and posting still works` | `packages/core/src/journeys.test.ts`, msw only: proved on the server by sahildave/gitback#751; `packages/expo/src/__tests__/feedback-sheet.test.tsx`, fake core client |
| MATCH-01 | I see matching feedback before I post | test: `packages/core/src/journeys.test.ts` › `MATCH-01 I see matching feedback before I post`; test: `packages/expo/src/__tests__/feedback-sheet.test.tsx` › `MATCH-01 I type and see matching feedback with its Vote count after a short pause` | `packages/core/src/journeys.test.ts`, staging; `packages/expo/src/__tests__/feedback-sheet.test.tsx`, fake core client |
| VOTE-01 | I Vote and take it back, and a second Vote from one install counts once | test: `packages/core/src/journeys.test.ts` › `VOTE-01 I Vote and take it back, and a second Vote from one install counts once`; test: `packages/expo/src/__tests__/feedback-sheet.test.tsx` › `VOTE-01 I Vote on a match and take it back`; test: `packages/expo/src/__tests__/feedback-sheet.test.tsx` › `VOTE-01 a Vote on an item that left the Board says so, not that Feedback is off` | `packages/core/src/journeys.test.ts`, staging; `packages/expo/src/__tests__/feedback-sheet.test.tsx`, fake core client |
| BUG-01 | a bug with a screenshot is reported with the image | test: `packages/core/src/journeys.test.ts` › `BUG-01 a bug with a screenshot is reported with the image`; test: `packages/expo/src/__tests__/bug-report-sheet.test.tsx` › `BUG-01 I send a bug and it carries the screenshot taken before the sheet opened, the app version and the OS`; test: `packages/expo/src/__tests__/bug-report-sheet.test.tsx` › `BUG-01 sending a bug to a Board that is no longer claimed shows the Board isn't available line and keeps the text`; test: `packages/expo/src/__tests__/bug-report-sheet.test.tsx` › `BUG-01 sending a bug when Gitback answers with an error it does not document shows the server line and keeps the text` | `packages/core/src/journeys.test.ts`, staging; `packages/expo/src/__tests__/bug-report-sheet.test.tsx`, fake core client |
| KIT-01 | identify after a Vote keeps one Vote: same install id on both requests | test: `packages/core/src/journeys.test.ts` › `KIT-01 identify after a Vote keeps one Vote: same install id on both requests` | `packages/core/src/journeys.test.ts`, staging |
| KIT-02 | I attach a screenshot to a bug report from the Report a bug sheet, and can remove it | test: `packages/expo/src/__tests__/bug-report-sheet.test.tsx` › `KIT-02 I remove the screenshot and the bug is sent without it`; test: `packages/expo/src/__tests__/bug-report-sheet.test.tsx` › `BUG-01 I send a bug and it carries the screenshot taken before the sheet opened, the app version and the OS` | `packages/expo/src/__tests__/bug-report-sheet.test.tsx`, fake core client |
| KIT-03 | the Feedback and Report a bug sheets take my app's theme | test: `packages/expo/src/__tests__/kit.test.tsx` › `KIT-03 the Feedback sheet takes my app's theme on its primary button`; test: `packages/expo/src/__tests__/kit.test.tsx` › `KIT-03 the Report a bug sheet takes my app's theme on its primary button` | `packages/expo/src/__tests__/kit.test.tsx`, fake core client |
