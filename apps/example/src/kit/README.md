# Gitback kit for Expo

Send feedback and Report a bug, as source you copy into your app and change. Built for Expo SDK 58.

## Copy two folders

| From this repo | To your app | What |
|---|---|---|
| `apps/example/src/kit` | `src/kit` | The modals, their look and the shake. Leave out `__tests__` and `test` if you don't want the tests. |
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
npx expo install expo-application expo-crypto expo-image-picker expo-secure-store expo-sensors react-native-view-shot openapi-fetch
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
const { openFeedback, openBugReport, identify } = useGitback();
```

- `openFeedback()` opens Send feedback.
- `openBugReport()` captures the screen, then opens Report a bug with the screenshot attached. The End User can remove it.
- `identify(userId)` sends your own user id with each later post.

`FeedbackButton` and `BugReportButton` are ready-made buttons for the first two.

## Shake to report

Shake is off until your app turns it on. Call this inside `GitbackProvider`, with the value of a switch in your Settings:

```tsx
import { useShakeToReport } from "./src/kit/shake";

useShakeToReport(shakeToReport);
```

It does nothing in a development build, where a shake opens Expo's menu.

## Change the look

Pass `theme` to `GitbackProvider`, or change the defaults in `Look/theme.ts`:

```tsx
<GitbackProvider publishableKey={key} theme={{ colors: { accent: "#2f6b3f" }, radius: 10, fontFamily: "Georgia" }}>
```

A colour you leave out follows the phone's light or dark mode.

## What is in the folder

| Path | What |
|---|---|
| `Look` | Theme, shell, fields, buttons, glyphs and motion |
| `Modals` | Send feedback, Report a bug and the step after sending |
| `posts.ts` | What is sent, and which of the three error lines an answer shows |
| `screenshot.ts` | Screen capture and the photo picker |
| `shake.ts` | Shake to report |
| `storage.ts` | Keeps the install id in the secure store |

Keep `THIRD_PARTY_NOTICES.md` with the copy.
