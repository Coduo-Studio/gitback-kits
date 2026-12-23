# Feedback & Bugs on web: drawings against the build

The build is `apps/example-web/src/kit/feedback-dialog.tsx`, with `sent-step.tsx`, `matches.ts` and `visible-viewport.ts`. This covers every state of `AlignedWrite.dc.html`, `AlignedPhone.dc.html` and `feedback-states.png`. Support is not covered.

- **present**: built as drawn.
- **absent**: drawn, not in the build.
- **extra**: in the build, not drawn.

Checked by component tests, and by looking at the example in Chromium at 1280 × 800 in dark and light, at 390 × 844, and at 390 × 410 for the page above a keyboard. Not checked on a phone.

## Every write state

| Element | State | Note |
|---|---|---|
| Dialog 460 wide, 20 px padding, 14 px between parts | present | 16 px padding on a phone. |
| "Feedback & Bugs", 18 px semibold | present | Line height 32 px, where the drawing has 24. The row is 32 px high in both. |
| Close, 32 px, muted, in line with the title | present | |
| Feature, Bug and Feedback pills; the chosen one filled | present | |
| Title and details in one box with Add image | present | |
| Placeholder for each type | present | "What would you like to do?", "What went wrong?", "What is on your mind?" |
| Title, 16 px medium, room for the spinner at its end | present | |
| "Details (optional)", 14 px, 72 px high | present | |
| Add image | present | The foreground token at 82.5%, which gives the drawing's #d4d4d4 in dark. Full strength on hover. |
| Cancel, and Send at half strength until there is a title | present | |
| Focus ring around the whole box | extra | The drawing hides focus in the box. |
| "Use a PNG or JPEG under 5 MB." in the box | extra | As before. |
| Title, details, type and image fixed while a send runs, with Send off | extra | No drawing shows sending. |

## Looking for matches

| Element | State | Note |
|---|---|---|
| Spinner at the end of the title, "Looking for matches" | present | First search only. It stands still under reduced motion. |

## Matches while typing

| Element | State | Note |
|---|---|---|
| "Someone asked this already" | present | |
| Bordered list, rows 40 px high with a line between | present | |
| Title on one line, cut with an ellipsis, whole on hover | present | |
| "Vote 14", 76 × 28 | present | Grows for a longer count. |
| List opens over 180 ms | present | At once under reduced motion. |
| List closes over 180 ms | absent | It goes at once. |
| "1 Vote" in the button's spoken name | extra | The drawing always says "Votes". |

## Voted

| Element | State | Note |
|---|---|---|
| "Voted 15", filled | present | |
| "Send mine anyway" (outline) and "Done" (main) | present | |
| Done off until the Vote is answered | extra | So a failed Vote is seen. |
| "Couldn't save your Vote. Try again." above the buttons | extra | As before. It goes when the row goes. |

## Bug, and an image

| Element | State | Note |
|---|---|---|
| "v1.4.2 · macOS 27.2" beside Add image | present | |
| Thumbnail 88 × 60 with Remove image | present | |
| Replace image | present | |

## Image dragged over

| Element | State | Note |
|---|---|---|
| "Drop image" with a dashed border over the box | present | Not for dragged text. |

## Failed

| Element | State | Note |
|---|---|---|
| "Couldn't send. Try again." above the buttons | present | |
| Cancel and Try again | present | With a voted row on screen the buttons stay "Send mine anyway" and "Done". |
| "Couldn't send this. Try rewording it." | extra | For a dropped post, with Send in place of Try again. As before. |

## Sent

| Element | State | Note |
|---|---|---|
| "Feature request sent", 18/24 semibold, for each type | present | "Bug report sent", "Feedback sent". |
| No X | present | Escape closes without saving. |
| The post's title, 14 px medium | present | A long one wraps. |
| "View post" with an arrow, 36 px high | present | Only when the answer carries a link. Opens a new tab. |
| Line between the post and the email | present | |
| "Email for replies", 40 px high, with Save | present | |
| Save at half strength until the address is valid | present | Off when the field is empty; with an invalid address a press shows the line below. |
| "Check your email address." above Done | present | It goes when the address is edited. |
| Done | present | Saves an edited address first. |
| Field filled with the remembered address or the `email` prop | extra | The drawing starts empty after a reload. |
| "Couldn't send. Try again." above Done | extra | For a failed Save, Stop emails or Done. |
| Address fixed while a save runs, with Save and Done off | extra | No drawing shows saving. |

## Email saved

| Element | State | Note |
|---|---|---|
| "Replies go to", 12 px muted, over the address | present | |
| Address on one line, cut with an ellipsis | present | Whole on hover, which is not drawn. |
| "Stop emails", 36 px high | present | Empties the field. |

## Held for review

| Element | State | Note |
|---|---|---|
| "It will be public once the team approves it." under the heading | present | |
| The post's title and no View post | present | |
| Email for replies, Save, Stop emails and Done, as for Sent | present | |

## Phone, above the keyboard

| Element | State | Note |
|---|---|---|
| 16 px padding, 16 px from each side, 12 px above the keyboard | present | The 12 px holds when the dialog fills the space; a shorter one is centred. |
| Details in 16 px text, one line high | present | 32 px, where the drawing has 30, so the line is not cut. |
| Details grow to 72 px as they fill | extra | The drawing stays at one line. |
| Body scrolls; the title and buttons stay | present | |
| "Couldn't send" line inside the scrolling body | absent | It stays with the buttons, as the README asks. |
