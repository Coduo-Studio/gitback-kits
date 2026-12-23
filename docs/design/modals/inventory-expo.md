# Modals in Expo: boards against the build

The build is `apps/example/src/kit/{Look,Modals}` and `apps/example/SettingsScreen.tsx`. It covers all 26 boards.

- **present**: built as the board or the README draws it.
- **absent**: on the board, not in the build.
- **extra**: in the build, not on the board.

Checked by component tests and by drawing the rendered styles in Chrome beside boards 02, 03, 05 to 08, 10 to 17, 20, 21 and 23 to 26. Nothing here was checked on a phone or a simulator: #30 does that.

The status bar, the home bar and the keyboard on every board are the system's. They are not built.

## 01 Settings

| Element | State | Note |
|---|---|---|
| Back, Settings title | present | |
| Send feedback row | present | |
| Report a bug row | present | |
| Request a feature row | present | |
| Contact support row | present | |
| Shake to report a bug, with a switch | present | Off at first. The board draws it on. |
| No row for an action left out of `actions` | extra | The switch goes with Report a bug. |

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

## 07 to 10 Request a feature: empty, loading, matches, one voted

| Element | State | Note |
|---|---|---|
| Shell, well, close button, details, screenshot, Cancel, Send | present | The same parts as Send feedback. |
| Title "Request a feature" | present | |
| First field, "What would you like to do?" | present | |
| Three loading rows, labelled "Looking for matches" (08) | present | Until the first answer. Later searches keep the shown rows until they are answered. |
| Up to three match rows above the well (09) | present | A title takes up to two lines. |
| Vote with its count, outlined | present | Fills on touch down. VoiceOver also hears the count: "Vote on …, 14 Votes". |
| Voted with its count, filled (10) | present | "Take back Vote on …, 7 Votes". |
| Done in place of Cancel after a Vote (10) | present | Cancel comes back when the Vote is taken back. |
| Rows scroll when the room above the keyboard is short | present | |
| Votes at 50%, off while sending | extra | No board draws sending with matches. |

A match you voted on earlier shows Vote again after the modal is reopened, because `/v1` does not say which posts an install voted on. A second Vote still counts once. A failed Vote goes back with no error line.

## 11 and 12 Contact support: empty, filled

| Element | State | Note |
|---|---|---|
| Shell, well, close button, Cancel, Send | present | The same parts as Send feedback. |
| Title "Contact support" | present | |
| First field, "How can we help?" | present | At least three lines. Return starts a new line. |
| "Your email", with the email keyboard | present | |
| Send, off until there is a message and a valid email | present | |
| Error line after a failed send | extra | The README names it. The same three lines as the other actions. |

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
| Match rows with Votes, and Done in place of Cancel (19) | present | |

## 21 Support, sent

| Element | State | Note |
|---|---|---|
| Title "Message sent", no close button | present | |
| "We'll reply to …" | present | Wraps when the email is long. |
| Done | present | |

## 22 and 23 Dark feedback and bug

| Element | State | Note |
|---|---|---|
| Dark colours on every part of boards 04 and 06 | present | Follows the phone's setting. |
| Dark Settings screen | present | |

## 24 and 25 Dark request and support

| Element | State | Note |
|---|---|---|
| Dark colours on every part of boards 10 and 12 | present | Follows the phone's setting. |

## 26 Brand look

| Element | State | Note |
|---|---|---|
| Colours, radius and font from `theme` on every part of board 10 | present | A colour the app gives is used in both light and dark. |

## Motion

| Element | State | Note |
|---|---|---|
| Open and close: fade and scale from 0.96 | present | |
| Shell follows the keyboard | present | On Android it moves once the keyboard is up, because Android reports nothing earlier. |
| Step, error line, match row and screenshot changes: 150 ms fade, height on a spring | present | |
| Reduce Motion: fades only | present | The shell moves to its place without a slide. |
| Pills scale to 0.97 while pressed | present | |
