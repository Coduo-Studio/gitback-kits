# shadcn kit design

Feedback & Bugs and Support, plain shadcn. Synced 2026-12-23 from the canvas, version `1798024233-7dfa`:
https://claude.ai/artifact/SkCi7F2XeiRAvR4gqcNTRw (rows "Proposed: aligned with the phone kits" and Support).

| File | What it is |
|---|---|
| `AlignedWrite.dc.html` | Feedback & Bugs, every state. Its markup holds all of them; `START` picks the one it opens in |
| `AlignedPhone.dc.html` | The same dialog in a phone browser with the keyboard open: 16 px padding, a shorter details box with 16 px text, and a body that scrolls while the title and buttons stay. Keep the "Couldn't send" line with the buttons, not in the scrolling body as drawn |
| `feedback-states.png` | Nine of the states below and the phone view; the image dragged over is only in the markup |
| `Support.dc.html`, `SupportSent.dc.html`, `SupportFailed.dc.html` | Support |

The files hold sample posts and inline styles. Take the layout, words and sizes; use the kit's shadcn components and tokens for the rest.
`toggleRows`, `seeRows`, `hideRows` and `seeing` are left over from other variants: the list of matches never collapses.

## Feedback & Bugs states

| State | `START` differs from empty by |
|---|---|
| Write | nothing |
| Looking for matches | `title`, `matches: "loading"` |
| Matches while typing | `title`, `matches: "found"` |
| Voted | `title`, `details`, `image: true`, `matches: "found"`, first of `votes` true |
| Bug | `kind: "bug"`, `title`, `details`, `image: true` |
| Image dragged over | `dragging: true` |
| Sent | `screen: "done"`, `title` |
| Email saved | `screen: "done"`, `title`, `email`, `saved: true` |
| Held for review | `screen: "done"`, `title`, `held: true` |
| Failed | `title`, `details`, `matches: "found"`, `failed: true` |
