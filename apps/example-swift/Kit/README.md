# Gitback kit for SwiftUI

Send feedback, Report a bug, Request a feature and Contact support, as source you copy into your app and change. They come as four modals, or as one Feedback & Support screen with a tab for each. For iOS 17 and later. It needs no packages.

## Copy the folder

Copy `apps/example-swift/Kit` into your app target. It has these parts:

| Path | What | Copy it when |
|---|---|---|
| `Core` | The client for Gitback's `/v1` API, the form and all the words | always |
| `Look` | Theme, buttons, fields, match rows, result cards, screenshot and shake | always |
| `Modals` | The four modals | you want modals |
| `Screen` | The one screen: its tabs and composer | you want one screen |

`Modals` and `Screen` don't use each other, so you can delete either.

## Put your key in

Copy your Board's publishable key and make one client with it. The key is made to ship inside an app:

```swift
let gitback = GitbackClient(key: "gb_pk_your_publishable_key")
```

In the example app it goes in `App/ExampleBoard.swift`, or in the environment variable `GITBACK_KEY` of the Xcode scheme. `baseURL` is only for a Gitback server other than `https://gitback.us`.

## Open a modal

Add `gitbackModals` once, on your app's root view or on the view your buttons are in. Set the binding to open a modal. It goes back to `nil` when the modal closes:

```swift
@State private var opening: GitbackOpening?

List {
  Button("Send feedback") { opening = GitbackOpening(.feedback) }
  Button("Report a bug") { opening = GitbackOpening(.bug, screenshot: GitbackScreenshot.capture()) }
  Button("Request a feature") { opening = GitbackOpening(.request) }
  Button("Contact support") { opening = GitbackOpening(.support) }
}
.gitbackModals($opening, client: gitback)
```

`GitbackScreenshot.capture()` takes a picture of your app's window. Leave it out to open a bug without one. The End User can remove it or choose another photo.

The modal opens over the view that has the modifier. A sheet of yours needs its own `gitbackModals` inside it.

## Or show one screen

Push `FeedbackSupportScreen` in your `NavigationStack`. It sets the title, and your stack draws the bar and Back:

```swift
NavigationLink(GitbackWords.pageTitle) {
  FeedbackSupportScreen(client: gitback)
}
```

It opens on Bug. To show fewer tabs, pass them: `FeedbackSupportScreen(client: gitback, actions: [.bug, .feedback])`.

## Shake to report

Shake is off until your app turns it on. Put `gitbackModals` and `gitbackShakeToReport` on your app's root view, and pass the value of a switch in your Settings. On a Settings page, shake works only while that page exists. The kit captures the window first, then hands you the screenshot:

```swift
RootView()
  .gitbackModals($opening, client: gitback)
  .gitbackShakeToReport(shakeToReport) { screenshot in
    guard opening == nil else { return }
    opening = GitbackOpening(.bug, screenshot: screenshot)
  }
```

For the one screen, push it on the root `NavigationStack`. Keep the guard: without it a second shake swaps the page for a new one, with a picture of the kit itself:

```swift
struct FeedbackPage: Hashable {
  var screenshot: Data?
}

@State private var path: [FeedbackPage] = []

NavigationStack(path: $path) {
  HomeView()
    .navigationDestination(for: FeedbackPage.self) { page in
      FeedbackSupportScreen(client: gitback, screenshot: page.screenshot)
    }
}
.gitbackShakeToReport(shakeToReport) { screenshot in
  guard path.isEmpty else { return }
  path = [FeedbackPage(screenshot: screenshot)]
}
```

If your stack has other pages too, make the feedback page one case of your own route enum, check that `path.last` is not that case, and `append` it.

While one of your own sheets is open, a shake cannot open the modal from the root, so guard for that too. `App/SettingsScreen.swift` in the example has both shapes behind one shake.

Shake works by overriding `motionEnded` in an extension of `UIWindow`, in `Look/GitbackShake.swift`. If your app already does that, keep one and post `.gitbackShake` from it.

## Change the look

The colours are the system's and follow light and dark mode. Set your own above the kit:

```swift
.environment(\.gitbackTheme, GitbackTheme(accent: .green, radius: 10, fontName: "Georgia"))
```

Buttons are glass on iOS 26 and flat on iOS 17 and 18. For flat buttons everywhere, pass `usesGlassWhereAvailable: false`. That choice is made in one place, `GitbackSurface` in `Look/GitbackButtons.swift`.
