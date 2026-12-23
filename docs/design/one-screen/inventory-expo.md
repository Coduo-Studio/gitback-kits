# One screen in Expo: boards against the build

The build is `apps/example/src/kit/{Look,Screen}`, `apps/example/App.tsx` and `apps/example/SettingsScreen.tsx`. It covers boards 01 to 18. Board 19 is the modal: see `../modals/inventory-expo.md`.

- **present**: built as the board or the README draws it.
- **absent**: on the board, not in the build.
- **extra**: in the build, not on the board.

Checked by component tests and by drawing the rendered styles in Chrome beside boards 02, 03 and 05 to 18. Nothing here was checked on a phone or a simulator: #30 does that.

The status bar, the home bar and the keyboard on every board are the system's. They are not built.

## 01 Settings

| Element | State | Note |
|---|---|---|
| Back, Settings title | present | |
| Feedback & Support row | present | |
| Shake to report a bug, with a switch | present | Off at first. The board draws it on. |
| Group titles "Modals" and "One screen", and the modals' rows and switch | extra | The example shows both shapes. Turning one switch on turns the other off, because a shake opens one thing. |
| No switch when Report a bug is left out of `actions` | extra | |

## On every board: bar, tabs, page

| Element | State | Note |
|---|---|---|
| Page in `background` under the `inset` tint | present | |
| Back chevron and "Feedback & Support", centred | present | Drawn by the kit when the app passes `onBack`. Without it the app's own navigator draws the bar. |
| Tabs Bug, Feedback, Request, Support; opens on Bug | present | |
| Selected tab: filled, semibold, small shadow | present | |
| No tab for an action left out of `actions` | extra | The first tab left opens. The README names it; no board draws it. |
| Tab labels shrink when the font is large | extra | |
| Column 16 from each side, 8 apart, 8 above the keyboard or 42 above the bottom edge | present | |
| Rows and result cards scroll when the room is short | extra | |

## 02 to 04 Bug and Feedback: empty, with a screenshot, filled

| Element | State | Note |
|---|---|---|
| Composer | present | |
| "What went wrong?", "What is on your mind?" | present | |
| Caret in the first field, in `accent` | present | |
| "Details (optional)" | present | One to five lines, then it scrolls. |
| Add screenshot, round | present | Stays beside a thumbnail, and then replaces it. |
| Send, round, off at 35% until there is a title | present | |
| Thumbnail in its own row above the text, with Remove | present | |
| Title, details, screenshot and email kept when the tab changes | extra | No board draws a switch. |
| Text over the next tab's limit is kept | extra | Three texts can do this: a long Support message, a bug whose first field is over 200 characters, and details from Feedback or Request that pass 5,000 together with the title on Bug. On Feedback and Request a first field over 200 characters goes into the body with the details, and the title is cut. When the text sent would pass 5,000 characters Send stays off, with no line that says why. |

## 05 and 06 Request: matches loading, one voted

| Element | State | Note |
|---|---|---|
| "What would you like to do?" | present | On no board here; the words are from the modals. |
| Three loading rows | present | |
| Up to three match rows, 52 high, above the composer | present | |
| Vote and Voted with their counts | present | |
| Rows go when another tab is chosen, and are looked up again on return | extra | |
| Votes at 50%, off while sending | extra | No board draws sending with matches. |

## 07 and 08 Support: empty, filled

| Element | State | Note |
|---|---|---|
| "Your email", 60 high, above the composer | present | With the email keyboard. |
| "How can we help?" | present | Return starts a new line. |
| No details and no screenshot | present | Both are kept for the other tabs and not sent, also after the message is sent. |
| Send, off until there is a message and a valid email | present | |

## 09 Sending

| Element | State | Note |
|---|---|---|
| Keyboard down, title and details in `muted` | present | |
| Add screenshot at 35%, off | present | |
| Ring spinner in Send | present | The system's own spinner. |
| Tabs and Back drawn as usual | present | The tabs do nothing while sending. Back leaves: the post is still sent, but its answer is not shown. |

## 10 to 12 Posted, email saved, held for review

| Element | State | Note |
|---|---|---|
| Result card: title, post title, View post, divider | present | |
| Email for replies, with Save | present | |
| "Replies go to", the email, Stop emails | present | |
| Held for review, with no View post | present | |
| Empty composer under the card | present | |
| Card goes when the next post is typed | present | |
| Card goes when another tab is chosen | extra | |
| Error line under the card when the email cannot be saved or stopped | extra | "Couldn't send. Try again." |

## 13 Support, sent

| Element | State | Note |
|---|---|---|
| "Message sent" and "We'll reply to …" | present | |
| Empty composer, no email field | present | The email field comes back, still filled, with the next message. |

## 14 Offline

| Element | State | Note |
|---|---|---|
| Warning glyph and line directly above the composer | present | |
| Title, details and screenshot kept | present | |
| The refused and over-the-limit lines | extra | The same words as the modals. |

## 15 to 17 Dark and brand

| Element | State | Note |
|---|---|---|
| Dark colours, selected tab in `text` at 22% over `background` | present | Follows the phone's setting. |
| Brand colours, radius and font, also on the bar and tabs | present | |

## 18 Android

| Element | State | Note |
|---|---|---|
| Back arrow, title on the left | present | |
| The arrow and the back press leave the screen | present | With `onBack`. Without it the app's own navigator does this. |
