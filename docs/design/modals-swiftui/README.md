# Modals in SwiftUI

The modals in `../modals/` with system colours. Approved 2026-12-23.
Canvas: https://claude.ai/artifact/RJGhe6om6wNHaftfvUommt (page "Modals, SwiftUI"). Re-read it before building.

Layout, copy, measurements, states and motion are the ones in `../modals/README.md`. States not drawn here are the same
as there.

| File | Title |
|---|---|
| `01-feedback` | Feedback, filled |
| `02-request` | Request, one voted |
| `03-support` | Support, filled |
| `04-posted` | Posted, email box |
| `05-refused` | Refused, text kept |
| `06-dark` | Dark: request, one voted |
| `07-glass-feedback` | iOS 26: feedback |
| `08-glass-request` | iOS 26: request, one voted |

## What differs from Expo

| | SwiftUI |
|---|---|
| `text` | black, white in dark |
| `accent` | system blue |
| `background` | white, `#1c1c1e` in dark |
| `muted` | `#6c6c70`, `#98989d` in dark |
| Screenshot | the system photo picker |
| Buttons | flat; on iOS 26 a look can use system glass (boards 07 and 08) |

The glass on boards 07 and 08 is an approximation. Use the system effect and judge it on a phone.
