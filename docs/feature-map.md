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
| POST-01 | I post feedback and it is saved with my install id | test: `packages/core/src/journeys.test.ts` › `POST-01 I post feedback and it is saved with my install id` | `packages/core/src/journeys.test.ts`, staging |
| POST-03 | posting past the cap gets capped | test: `packages/core/src/journeys.test.ts` › `POST-03 posting past the cap gets capped` | `packages/core/src/journeys.test.ts`, msw only: proved on the server by sahildave/gitback#751 |
| KEY-01 | a rotated key is refused | test: `packages/core/src/journeys.test.ts` › `KEY-01 a rotated key is refused` | `packages/core/src/journeys.test.ts`, msw only: proved on the server by sahildave/gitback#751 |
| PRIV-01 | on an unpublished Board I can post but cannot see matches, Vote or read the Roadmap | test: `packages/core/src/journeys.test.ts` › `PRIV-01 on an unpublished Board I can post but cannot see matches, Vote or read the Roadmap` | `packages/core/src/journeys.test.ts`, msw only: proved on the server by sahildave/gitback#751 |
| MATCH-01 | I see matching feedback before I post | test: `packages/core/src/journeys.test.ts` › `MATCH-01 I see matching feedback before I post` | `packages/core/src/journeys.test.ts`, staging |
| VOTE-01 | I Vote and take it back, and a second Vote from one install counts once | test: `packages/core/src/journeys.test.ts` › `VOTE-01 I Vote and take it back, and a second Vote from one install counts once` | `packages/core/src/journeys.test.ts`, staging |
| BUG-01 | a bug with a screenshot is reported with the image | test: `packages/core/src/journeys.test.ts` › `BUG-01 a bug with a screenshot is reported with the image` | `packages/core/src/journeys.test.ts`, staging |
| KIT-01 | identify after a Vote keeps one Vote: same install id on both requests | test: `packages/core/src/journeys.test.ts` › `KIT-01 identify after a Vote keeps one Vote: same install id on both requests` | `packages/core/src/journeys.test.ts`, staging |
| KIT-02 | I attach a screenshot to a bug report from the Report a bug sheet | planned: #3, the Expo ticket | — the sheet is in `@gitback/expo` |
| KIT-03 | the Feedback and Report a bug sheets take my app's theme | planned: #3, the Expo ticket | — the sheet is in `@gitback/expo` |
