# One screen with tabs

Futari's Feedback & Support layout with the kit's generic theme. Approved 2026-12-23.
Canvas: https://claude.ai/artifact/RJGhe6om6wNHaftfvUommt (page "One screen, Expo"). Re-read it before building.

Drawn for Expo. SwiftUI uses the same layout, words and states. Behaviour, copy, limits, result cards and
theme tokens are the ones in `../modals/README.md`; only what differs is here.

| File | Title |
|---|---|
| `01-settings` | Settings, one row |
| `02-bug-empty` | Bug, opens here |
| `03-bug-filled` | Bug, with a screenshot |
| `04-feedback` | Feedback, filled |
| `05-request-loading` | Request, matches loading |
| `06-request-voted` | Request, one voted |
| `07-support-empty` | Support, empty |
| `08-support-filled` | Support, filled |
| `09-sending` | Sending |
| `10-posted` | Posted, email box |
| `11-email-saved` | Email saved |
| `12-held` | Held for review |
| `13-support-sent` | Support, sent |
| `14-offline` | Offline, text kept |
| `15-dark-bug` | Dark: bug |
| `16-dark-request` | Dark: request, one voted |
| `17-brand` | Brand look: request, one voted |
| `18-android-screen` | Android: one screen |
| `19-android-modal` | Android: modal |

## Measurements

Points on the 402 × 874 frame. R is the `radius` token.

- Page: `background` under the `inset` tint. Composer, match rows, email field and cards: `background`, radius R + 8.
- Header: the host app's own navigation bar and back button, title "Feedback & Support".
- Tabs: 16 from each side, 44 high, 4 padding, radius R, `text` at 10%. Order: Bug, Feedback, Request, Support.
  Opens on Bug. Selected: `background` fill in light, `text` at 22% over `background` in dark, 15 semibold.
- Column: 16 from each side, 8 apart, stacked up from the bottom: 8 above the keyboard, or 42 above the bottom edge.
- Composer: padding 8. Title 17/24 medium, details 15/21, then Add screenshot and Send, each 44 × 44, radius R, 4 apart,
  level with the last line. A screenshot sits in its own row above the text.
- Support: a 60-high email field above the composer. No details, no screenshot.
- Matches: at least 52 high, above the composer, Request only.
- Error line: directly above the composer.
- After Send: the result card sits above an empty composer. It goes when the End User types the next post.
- Shake opens this screen on Bug with the screenshot attached.

## Android

Boards 18 and 19 show the system parts that change: font, keyboard, status bar, back arrow. The back button closes the
modal or leaves the screen. Not run on a device.
