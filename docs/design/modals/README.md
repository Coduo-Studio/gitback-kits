# Gitback modal kit: four actions, every state

The design for the modals a Client's app opens from Settings: Send feedback, Report a bug,
Request a feature and Contact support. It keeps today's Expo look (a centred rounded shell with an
inner well, title top left, small close button, two pills in the footer, above the keyboard) and
adds what Futari's screen has: a title and details, a screenshot on three actions, live matches
with Votes, an email for replies, and errors that keep the text.

Approved 2026-12-23. Canvas: https://claude.ai/artifact/RJGhe6om6wNHaftfvUommt (page "Modals, Expo"). Re-read it before
building: it may have been edited since. The SwiftUI version is in `../modals-swiftui/`, the one-screen shape in `../one-screen/`.

Design only. Built in Expo first, then SwiftUI. Nothing here needs a private platform API.

- `boards/*.html`: one static file per board, 402 × 874 pt, inline CSS, no scripts, no network.
  The theme tokens are the six custom properties on `:root` at the top of each file.
- `screens/*.png`: each board at 2× (804 × 1748), rendered in headless Chrome.
- `contact-sheet.png`: all boards, labelled.
- `reference/`: today's Expo modals and Futari's screen.

The keyboard, status bar and Settings screen are drawn stand-ins for the system's and the host
app's. Build none of them.

## Boards

| File | Title | What it shows |
|---|---|---|
| `01-settings` | Settings | One row per action, then the Shake to report a bug switch. |
| `02-feedback-empty` | Feedback, empty | Caret in the title, Send off, keyboard up. |
| `03-feedback-filled` | Feedback, filled | Title and details typed, Send on. |
| `04-feedback-screenshot` | Feedback, screenshot added | The thumbnail takes the place of Add screenshot. |
| `05-bug-empty` | Bug, opens with a screenshot | What Expo shows when it captured the screen before opening. |
| `06-bug-filled` | Bug, filled | |
| `07-request-empty` | Request, empty | Same as Feedback until the End User types. |
| `08-request-loading` | Request, matches loading | Three skeleton rows above the well. |
| `09-request-matches` | Request, matches | Three matching posts, each with a Vote button and count. |
| `10-request-voted` | Request, one voted | "Voted 7" filled, Cancel now reads Done. Also the tallest write state: matches, details and a screenshot. |
| `11-support-empty` | Support, empty | Message and a required email. No details, no screenshot. |
| `12-support-filled` | Support, filled | Email keyboard while the email has focus. |
| `13-sending` | Sending | Keyboard down, text dimmed, spinner in Send, Cancel and close off. |
| `14-posted` | Posted, email box | Post title, View post, an optional email for replies. |
| `15-posted-typing-email` | Posted, typing the email | The shell lifts above the email keyboard; Save turns on. |
| `16-email-saved` | Email saved | "Replies go to …" and Stop emails. |
| `17-held` | Held for review | No View post; the email box stays. |
| `18-refused` | Refused, text kept | Error line under the well, everything typed still there. |
| `19-over-limit` | Over the limit, text kept | Drawn on Request to show the matches stay. |
| `20-offline` | Offline, text kept | Drawn on Bug. |
| `21-support-sent` | Support, sent | "We'll reply to …". No thread list, no conversation. |
| `22-dark-feedback` … `25-dark-support` | Dark | One filled board per action. |
| `26-brand-request` | Brand look | Board 10 with only the tokens changed: cream, forest green, radius 10, a serif font. |

Not drawn, because only the title differs:

- Sending, Posted, Email saved, Held and the three errors look the same for Feedback, Bug and
  Request. They are drawn once.
- Support's sending and errors use the same dimming, spinner and error line as board 13 and 18.
- A request with no matches is board 03 with the Request title.

## Structure

Every modal is the same three parts, top to bottom, inside the shell:

1. **Match rows** (Request only, only while there are matches or they are loading).
2. **The well**: title, close button, fields, attachment.
3. **Error line** (only after a failed send), then **the footer**.

| Action | Title | First field (placeholder) | Second field | Attachment slot |
|---|---|---|---|---|
| Feedback | Send feedback | "What is on your mind?" | "Details (optional)" | Add screenshot |
| Bug | Report a bug | "What went wrong?" | "Details (optional)" | Add screenshot, or the captured one |
| Request | Request a feature | "What would you like to do?" | "Details (optional)" | Add screenshot |
| Support | Contact support | "How can we help?" | none | "Your email" (required) |

The modal title is the Settings row's label, so the End User sees the same words before and after
the tap. The question moved into the placeholder.

Send is on when the first field has text; Support also needs a valid email (`isEmail`).

### What is sent

| Action | Call | Fields |
|---|---|---|
| Feedback | `feedback`, kind `feedback` | `title` (200), `body` = details (5000), `screenshot` |
| Request | `feedback`, kind `feature` | the same |
| Bug | `bugs` | `text` = title, a blank line, details (5000 together), `screenshot` |
| Support | `support` | `message` (10 000), `email` (254) |
| Matches | `feedback-matches` | `q` = the title through `matchQuery` (500), 300 ms after the last keystroke |
| Email for replies | `feedback-email-post` / `-delete` | the post's id and the email |

Fields stop at their limit (`maxLength`). There is no counter.

## Measurements

All in points on the 402 × 874 frame. R is the `radius` token (22 by default).

**Stage**

- Scrim: black at 40% over the whole screen. A tap on it closes.
- Shell: 354 wide (24 from each side, at most 400). Padding 8, bottom 12. Corner radius R + 16.
  Fill: `background` under the `inset` tint. Shadow 0 / 12 / 24 at 25% black, and a 0.5 hairline of
  `text` at 10% so the edge shows on a dark screen.
- No keyboard: the shell is centred. Keyboard up: its bottom edge is 16 above the keyboard.
  It never goes higher than 56 from the top.

**Well**

- Fill `background`, corner radius R + 8, padding 20, bottom 16.
- Title: 22/28 semibold, `text`, one line, 40 clear on the right for the close button.
- Close: 30 circle, `text` at 10%, a 12 pt cross in `muted`, 19 from the top and 16 from the
  right. Tap area 44. Write steps only; result steps close with Done.
- First field: 17/24 medium, 14 under the title. It wraps; it is never clipped.
- Details: 15/21 regular, 6 under the first field, at least two lines high (42). Grows to five
  lines, then scrolls inside.
- Support message: 17/24 regular, at least three lines (72).
- Placeholders are `muted`. Typed text is `text`. The caret is `accent`.
- Attachment slot, 12 under the fields:
  - Add screenshot: a 36-high pill, `text` at 6%, photo glyph 18 and a 15/20 medium label in
    `text`. Tap area 44.
  - Thumbnail: 48 × 60, corner radius max(R − 8, 6), 0.5 `muted` edge. Remove: a 24 circle in
    `text` with a 2 pt `background` ring and a `background` cross, centred 4 in from the
    thumbnail's top-right corner. Tap area 44.
  - Support email: a 44-high field, `text` at 6%, corner radius max(R − 8, 6), 14 side padding,
    17/22 text.

**Footer**

- 12 under the well, 18 from the shell's sides, two equal pills 14 apart, each 44 high, radius R.
- Left (Cancel): `text` at 10%, label 16 medium in `text`.
- Right (Send): `accent`, label 16 semibold in `background`. Off: the whole pill at 35%.
- Result steps have one full-width Done pill in the Send style.

**Match rows** (Request)

- Above the well, 4 apart, 8 above the well. Each row: at least 48 high, fill `background`,
  corner radius min(R + 8, 24), padding 8, left 20.
- Title 15/20 in `text`, up to two lines.
- Vote: 32 high, at least 78 wide, radius R, 14 semibold. Not voted: 1 pt `accent` outline,
  `accent` label "Vote 14". Voted: `accent` fill, `background` label "Voted 15". Tap area 44 high.
  VoiceOver: "Vote on {title}" / "Take back Vote on {title}".
- Loading: three rows with a 12-high bar (`text` at 10%; 150, 190 and 120 wide) and a 78 × 32
  blank where the button goes. Labelled "Looking for matches".
- At most three rows. When the room above the keyboard is short, the rows scroll; the well and
  footer never shrink.

**Error line**

- Between the well and the footer, 12 from each, 18 from the shell's sides.
- An 18 pt warning glyph and 15/20 text, both in `text`, 8 apart. It wraps. `role=alert`.
- Refused: "Couldn't post this. Try rewording it." Over the limit: "Couldn't post this right now.
  Try again later." Offline: "Couldn't send. Try again."

**Result steps**

- Title "Posted", "Held for review" or "Message sent", in the well's title style.
- Post title: 17/24 medium, 14 under the title, wraps.
- View post: a 36 pill like Add screenshot, with an arrow glyph after the label. Opens the link.
- Divider: 1 high, `text` at 10%, 16 under View post, on every result step that has View post.
- Email box: the same 44 field as Support's, 16 under the divider (Held: 16 under the title), placeholder "Email for replies",
  with Save inside its right end (16 semibold `accent`; `muted` at 50% until the email is valid).
- Saved, stacked, 16 under the divider: "Replies go to" 15/20 in `muted`; 2 under it the email, 17/24 in `text`,
  wrapping anywhere; 12 under that a Stop emails pill, left-aligned with View post.
- Support sent: one 17/24 line, "We'll reply to {email}." When the confirmation mail did not go out (`mailed: false`), the line goes on: "We couldn't email you a confirmation."

**Tallest case**: board 10 with a two-line title is 482 high, which is exactly the room between
the top limit and the keyboard on this frame. Past that, the match rows scroll.

## Tokens

The design uses only what `theme.ts` already has. No new token is needed.

| Token | Used for |
|---|---|
| `background` | Well, match rows, labels on `accent` |
| `text` | Titles, typed text, Cancel label, error line, remove button |
| `accent` | Send, Done, Vote, Save, the caret |
| `muted` | Placeholders, close glyph, "Replies go to …", text while sending |
| `radius` | Pills (R), well (R + 8), shell (R + 16), inner fields and thumbnail (max(R − 8, 6)) |
| `fontFamily` | All text |

Derived, not set by the Client: the shell's `inset` tint (already in `theme.ts`), `text` at 6%
(quiet pills, email fields, skeleton buttons) and `text` at 10% (Cancel, close, skeleton bars,
shell hairline).

With the default tokens the small text passes 4.5:1 in both modes: `muted` and `accent` on
`background`, `background` on `accent`, and `text` on the Cancel tint.

## Keyboard

- A write step opens with the first field focused and the keyboard up.
- Return in the first field moves to details. It does not send.
- Support's email and the email for replies use the email keyboard and the email content type,
  so the system offers the End User's address. Return in the email for replies saves it.
- On Send the keyboard goes down and the shell settles to the centre. It stays down through
  sending, the result and any error. Tapping a field brings it back.
- The shell follows the keyboard's own frame and animation (Expo: the keyboard events `ui.tsx`
  uses today; SwiftUI: the keyboard safe area).
- Editing after an error removes the error line.

## Motion

Two movements, no bounce. With Reduce Motion on, everything is a 200 ms fade.

| What | How |
|---|---|
| Open | Scrim fades in over 200 ms; the shell fades in and scales from 0.96. Close is the reverse. |
| Keyboard up or down | The shell moves with the keyboard, using the keyboard's duration. |
| Step change (write → sending → result, error line in or out) | Content cross-fades in 150 ms while the shell's height moves on a spring: response 0.35, damping 1. |
| Match rows in or out | The same spring; rows fade in 150 ms. The shell grows upward, so the well and the caret do not move. |
| Vote | The button fills on touch down and the count changes at once. A failed Vote goes back. |
| Screenshot in or out | The thumbnail and Add screenshot cross-fade in 150 ms; the well's height uses the spring. |
| Pills | Scale to 0.97 while pressed, as today. |

## Choices

1. **Matches show while typing, above the well.** The alternative was today's separate "Someone
   asked this already" step after Send. Inline wins because the End User sees the duplicate
   before writing details or adding a screenshot, and can Vote in one tap. The rows go above the
   well because the shell is pinned to the keyboard and grows upward: rows added at the top move
   nothing the End User is typing in. They fit: three rows plus the full form is 482 pt at most.
2. **After a Vote, Cancel reads Done.** Closing no longer throws anything away, since the Vote
   stays. Send stays the main button, so the End User can still post their own.
3. **The title is the action's name; the question is the placeholder.** Today's question titles
   wrap to two lines and differ from the Settings row. A one-line title also gives the fields
   the room.
4. **Errors are a line in the write step, not a "Not sent" step.** The text, details, screenshot
   and matches stay on screen and Send is right there. This replaces Back and Try again.
5. **Add screenshot and the thumbnail share one slot**, and Support's email sits in the same
   slot, so all four wells have the same outline.
6. **One Save button inside the email box** instead of a label, a field and a full-width button.
   The placeholder "Email for replies" carries the meaning.
7. **Held reads "Held for review"** with the post's title and no sentence under it.
8. **Larger close button (30, was 22), Cancel label in `text` (was `muted`).** `muted` on the
   Cancel tint was about 3.5:1.
9. **Send off is `accent` at 35%** (was a grey tint), so it still reads as the main button.
10. **Result steps have no close button.** Done and a tap on the scrim both close.

## Weak or unchecked

- The remove button's 44 pt tap area overlaps the last line of details by about 10 pt.
- Labels on `accent` use `background`. A Client with a light accent on a light background needs
  a darker accent; there is no separate token for it.
- The match rows have no heading. The Vote buttons are meant to say what they are.
- Larger text sizes are not drawn. The fields and rows wrap, but the 482 pt budget gets tighter
  and the match rows will scroll sooner.
- Small phones (iPhone SE height) are not drawn.
- A failed Vote and a failed email save are not drawn. The email save shows the offline error
  line.
