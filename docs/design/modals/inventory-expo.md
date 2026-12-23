# Modals in Expo: boards against the build

The build is `apps/example/src/kit/{Look,Modals}` and `apps/example/SettingsScreen.tsx`. It covers boards 01 to 06 and 13 to 23. Boards 07 to 12 and 24 to 26 come with #26.

- **present**: built as the board or the README draws it.
- **absent**: on the board, not in the build.
- **extra**: in the build, not on the board.

Checked by component tests and by drawing the rendered styles in Chrome beside boards 02, 03, 05, 06, 13 to 17, 20 and 23. Nothing here was checked on a phone or a simulator: #30 does that.

The status bar, the home bar and the keyboard on every board are the system's. They are not built.

## 01 Settings

| Element | State | Note |
|---|---|---|
| Back, Settings title | present | |
| Send feedback row | present | |
| Report a bug row | present | |
| Request a feature row | absent | #26 |
| Contact support row | absent | #26 |
| Shake to report a bug, with a switch | present | Off at first. The board draws it on. |

## 02 to 04 Send feedback: empty, filled, with a screenshot

| Element | State | Note |
|---|---|---|
| Scrim; a tap closes | present | |
| Shell with tint, hairline and shadow, 16 above the keyboard | present | |
| Well, title "Send feedback" | present | |
| Close button | present | |
| First field, "What is on your mind?" | present | |
| Caret in the first field, in `accent` | present | |
| "Details (optional)" | present | Two to five lines, then it scrolls. |
| Add screenshot, with the photo glyph | present | Opens the photo library. |
| Thumbnail in place of Add screenshot | present | |
| Remove screenshot | present | |
| Cancel | present | |
| Send, off at 35% until there is a title | present | |
| First field scrolls inside itself | extra | Only when a long title and long details do not both fit above the keyboard. |

## 05 and 06 Report a bug: with a captured screenshot, filled

| Element | State | Note |
|---|---|---|
| Shell, well, close button, details, Cancel, Send | present | The same parts as Send feedback. |
| Title "Report a bug" | present | |
| First field, "What went wrong?" | present | |
| Captured screenshot as the thumbnail, with Remove | present | |
| Add screenshot | extra | Shown after Remove, or when the capture fails. The README names it; no Bug board draws it. |

## 13 Sending

| Element | State | Note |
|---|---|---|
| Keyboard down, shell in the centre | present | |
| Title and details in `muted` | present | |
| Close and attachment at 50%, off | present | |
| Cancel at 50%, off | present | |
| Ring spinner in Send | present | The system's own spinner, so Android and iOS each draw theirs. |
| Scrim tap and Android's back press do nothing | extra | Otherwise the answer would be lost. |

## 14 and 15 Posted, and typing the email

| Element | State | Note |
|---|---|---|
| Title "Posted", no close button | present | |
| Post title | present | |
| View post, with the arrow glyph | present | |
| Divider | present | |
| Email for replies field | present | |
| Save inside the field, off until the email is valid | present | |
| Shell lifts above the email keyboard | present | |
| Done | present | |
| Error line when the email cannot be saved or stopped | extra | The README names it for saving. "Couldn't send. Try again." |

## 16 Email saved

| Element | State | Note |
|---|---|---|
| Title, post title, View post, divider, Done | present | |
| "Replies go to" and the email | present | |
| Stop emails | present | Brings back the empty email field. |

## 17 Held for review

| Element | State | Note |
|---|---|---|
| Title "Held for review" | present | |
| Post title | present | |
| No View post and no divider | present | |
| Email for replies, Save | present | |
| Done | present | |

## 18 to 20 Refused, over the limit, offline

| Element | State | Note |
|---|---|---|
| Title, details and screenshot kept | present | |
| Warning glyph and error line, as an alert | present | |
| "Couldn't post this. Try rewording it." | present | |
| "Couldn't post this right now. Try again later." | present | |
| "Couldn't send. Try again." | present | Also for every failure the design does not name. |
| Cancel and Send | present | Send sends again. |
| Match rows with Votes, and Done in place of Cancel (19) | absent | Board 19 is drawn on Request a feature: #26. |

## 21 Support, sent

| Element | State | Note |
|---|---|---|
| Title "Message sent" | absent | #26 |
| "We'll reply to …" | absent | #26 |
| Done | absent | #26 |

## 22 and 23 Dark feedback and bug

| Element | State | Note |
|---|---|---|
| Dark colours on every part of boards 04 and 06 | present | Follows the phone's setting. |
| Dark Settings screen | present | |

## Motion

| Element | State | Note |
|---|---|---|
| Open and close: fade and scale from 0.96 | present | |
| Shell follows the keyboard | present | On Android it moves once the keyboard is up, because Android reports nothing earlier. |
| Step, error line and screenshot changes: 150 ms fade, height on a spring | present | |
| Reduce Motion: fades only | present | The shell moves to its place without a slide. |
| Pills scale to 0.97 while pressed | present | |
