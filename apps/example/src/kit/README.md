# Gitback kit for Expo

Send feedback, Report a bug, Request a feature and Contact support, as source you copy into your app and change. They come as four modals, or as one Feedback & Support screen with a tab for each. Built for Expo SDK 58.

## Copy two folders

| From this repo | To your app | What |
|---|---|---|
| `apps/example/src/kit` | `src/kit` | The modals, the one screen, their look and the shake. Leave out `__tests__` and `test` if you don't want the tests. |
| `packages/core/src` | `src/gitback-core` | The client for Gitback's `/v1` API. Leave out `*.test.ts`. |

The kit imports the client as `@gitback/core`. Point that name at your copy in `tsconfig.json`. Expo's bundler reads it too:

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "paths": { "@gitback/core": ["./src/gitback-core"] }
  }
}
```

Restart the bundler after changing it.

## Install the packages

```bash
npx expo install expo-application expo-crypto expo-image-manipulator expo-image-picker expo-secure-store expo-sensors react-native-view-shot openapi-fetch
```

`expo-sensors` is only for shake to report. Without it, delete `shake.ts`.

Add the photo picker to the plugins in `app.json`, then make a new native build. The kit only opens the photo library, so it asks for neither the camera nor the microphone:

```json
[
  "expo-image-picker",
  {
    "photosPermission": "Choose a screenshot to send with your feedback or bug report.",
    "cameraPermission": false,
    "microphonePermission": false
  }
]
```

If your app uses the camera or the microphone, leave those two lines out.

## Put your key in

Copy your Board's publishable key and pass it to `GitbackProvider`, around your whole app. The key is made to ship inside an app. The example reads it from `EXPO_PUBLIC_GITBACK_KEY` in `.env.local`:

```tsx
import { GitbackProvider } from "./src/kit";

export default function App() {
  return (
    <GitbackProvider publishableKey={process.env.EXPO_PUBLIC_GITBACK_KEY!}>
      <YourApp />
    </GitbackProvider>
  );
}
```

`baseUrl` is only for a Gitback server other than `https://gitback.us`.

## Open a modal

```tsx
const { openFeedback, openBugReport, openFeatureRequest, openSupport, identify, signOut } = useGitback();
```

- `openFeedback()` opens Send feedback.
- `openBugReport()` captures the screen, then opens Report a bug with the screenshot attached. The End User can remove it.
- `openFeatureRequest()` opens Request a feature. While the End User types a title, posts that already ask for it show above it with a Vote button. On an unpublished Board none show, and the request is still sent.
- `openSupport()` opens Contact support, which needs a message and an email for the reply.
- `identify(userId)` sends your own user id with each later post, Vote and Support message.
- `signOut()` stops sending it. Call it from your own sign-out, so the next person on the device posts as nobody until they sign in.

`FeedbackButton`, `BugReportButton`, `FeatureRequestButton` and `SupportButton` are ready-made buttons for the four.

## Or show one screen

`FeedbackSupportScreen` holds all four behind tabs: Bug, Feedback, Request, Support. Put it inside `GitbackProvider`, as a screen of your app:

```tsx
import { FEEDBACK_SUPPORT_TITLE, FeedbackSupportScreen } from "./src/kit";

<Stack.Screen name="Feedback" options={{ title: FEEDBACK_SUPPORT_TITLE }}>
  {({ route }) => <FeedbackSupportScreen capturedScreenshot={route.params?.capturedScreenshot} />}
</Stack.Screen>
```

- Your navigator draws the bar with the title and Back, and handles Android's back press.
- No navigator? Pass `onBack`. The screen then draws its own bar, and Android's back press calls `onBack` too. Pass the room for the status bar as `style={{ paddingTop }}`. `App.tsx` in the example does this.
- `capturedScreenshot` is read once, when the screen opens.
- What the End User typed stays when they switch tabs. It is gone once they leave the screen.

To ship only this screen, delete `Modals` and `buttons.tsx`, the line in `index.ts` that exports the buttons, and in `GitbackProvider.tsx` the imports from `Modals`, the four lines that draw them and `close`. To ship only the modals, delete `Screen` and its line in `index.ts`.

## Pick the actions

All four show unless you pass `actions`:

```tsx
<GitbackProvider publishableKey={key} actions={["feedback", "bug", "request"]}>
```

An action you leave out never opens: its ready-made button draws nothing, and it has no tab on the one screen. Leaving out `bug` also turns shake to report off.

To draw your own Settings rows, go through `actions` from `useGitback()` and take each label from `ACTION_TITLES`. They come in one fixed order: feedback, bug, request, support.

## Shake to report

Shake is off until your app turns it on. Call this inside `GitbackProvider`, with the value of a switch in your Settings:

```tsx
import { useShakeToReport } from "./src/kit/shake";

useShakeToReport(shakeToReport);
```

A shake opens Report a bug. To open the one screen on Bug instead, pass a function that shows it. The kit captures the screen first and hands you the screenshot, or `null` when the capture fails. Do nothing if the screen is already open:

```tsx
useShakeToReport(shakeToReport, (capturedScreenshot) => {
  if (navigation.getCurrentRoute()?.name !== "Feedback") navigation.navigate("Feedback", { capturedScreenshot });
});
```

`openBugScreen(show)` from `useGitback()` does the same for a button of your own.

Shake does nothing in a development build, where a shake opens Expo's menu.

## Change the look

Pass `theme` to `GitbackProvider`, or change the defaults in `Look/theme.ts`:

```tsx
<GitbackProvider publishableKey={key} theme={{ colors: { accent: "#2f6b3f" }, radius: 10, fontFamily: "Georgia" }}>
```

A colour you leave out follows the phone's light or dark mode.

## What is in the folder

| Path | What |
|---|---|
| `Look` | Theme, shell, fields, buttons, match rows, result cards, glyphs, keyboard and motion |
| `Modals` | The four modals and the step after sending |
| `Screen` | The one screen: its bar, tabs and composer |
| `actions.ts` | The four actions, their titles and questions |
| `context.ts` | `useGitback()` |
| `matches.ts` | The search for matching posts, and Votes |
| `sending.ts` | Sending, sent and failed, shared by the modals and the one screen |
| `posts.ts` | What is sent, and which of the three error lines an answer shows |
| `screenshot.ts` | Screen capture, and the photo picker, which shrinks a photo to fit the 5 MB limit |
| `shake.ts` | Shake to report |
| `storage.ts` | Keeps the install id in the secure store |

Keep `THIRD_PARTY_NOTICES.md` with the copy.
