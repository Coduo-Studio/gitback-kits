import SwiftUI

struct SettingsScreen: View {
  enum Shape: Sendable {
    case modal
    case oneScreen
  }

  struct FeedbackPage: Hashable {
    var screenshot: Data?
  }

  private static let rows: [GitbackAction] = [.feedback, .bug, .request, .support]

  let client: GitbackClient
  @State var shakeOpens: Shape? = nil
  @State private var opening: GitbackOpening?
  @State private var path: [FeedbackPage] = []

  var body: some View {
    NavigationStack(path: $path) {
      List {
        Section("Modals") {
          ForEach(Self.rows, id: \.self) { action in
            row(GitbackWords.title(of: action)) {
              opening = GitbackOpening(action, screenshot: action == .bug ? GitbackScreenshot.capture() : nil)
            }
          }
          shakeSwitch(for: .modal)
        }
        Section("One screen") {
          row(GitbackWords.pageTitle) { path = [FeedbackPage()] }
          shakeSwitch(for: .oneScreen)
        }
      }
      .navigationTitle("Settings")
      .navigationDestination(for: FeedbackPage.self) { page in
        FeedbackSupportScreen(client: client, screenshot: page.screenshot)
      }
    }
    .gitbackModals($opening, client: client)
    .gitbackShakeToReport(shakeOpens != nil) { screenshot in
      guard opening == nil, path.isEmpty else { return }
      switch shakeOpens {
      case .modal: opening = GitbackOpening(.bug, screenshot: screenshot)
      case .oneScreen: path = [FeedbackPage(screenshot: screenshot)]
      case nil: break
      }
    }
  }

  private func row(_ title: String, open: @escaping () -> Void) -> some View {
    Button(action: open) {
      HStack {
        Text(title).foregroundStyle(Color.primary)
        Spacer()
        Image(systemName: "chevron.right")
          .font(.footnote.weight(.semibold))
          .foregroundStyle(Color(uiColor: .tertiaryLabel))
          .accessibilityHidden(true)
      }
      .contentShape(.rect)
    }
  }

  private func shakeSwitch(for shape: Shape) -> some View {
    Toggle(
      GitbackWords.shakeToReport,
      isOn: Binding { shakeOpens == shape } set: { shakeOpens = $0 ? shape : nil })
  }
}
