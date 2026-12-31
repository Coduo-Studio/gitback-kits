import SwiftUI

struct FeedbackSupportScreen: View {
  @State private var form: GitbackForm
  @FocusState private var focus: GitbackField?
  private let opensKeyboard: Bool
  @Environment(\.gitbackTheme) private var theme

  init(client: GitbackClient, actions: [GitbackAction] = GitbackAction.allCases, screenshot: Data? = nil) {
    self.init(form: GitbackForm(client: client, actions: actions, opensOn: .bug, screenshot: screenshot))
  }

  init(form: GitbackForm, opensKeyboard: Bool = true) {
    _form = State(initialValue: form)
    self.opensKeyboard = opensKeyboard
  }

  var body: some View {
    VStack(spacing: 0) {
      GitbackTabBar(form: form)
      column.frame(maxHeight: .infinity, alignment: .bottom)
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 8)
    .background { GitbackInsetFill(shape: Rectangle()).ignoresSafeArea() }
    .navigationTitle(GitbackWords.pageTitle)
    .navigationBarTitleDisplayMode(.inline)
    .task { if opensKeyboard { focus = .title } }
    .task { await form.loadBadgeLink() }
    .onChange(of: form.action) {
      if focus != nil { focus = .title }
    }
  }

  private var column: some View {
    VStack(spacing: 8) {
      if let result = form.result {
        GitbackResultCard(form: form, result: result, focus: $focus)
          .layoutPriority(-1)
          .transition(GitbackMotion.contentFade)
      }
      if form.matches != .none {
        GitbackMatchRows(form: form, place: .page)
          .layoutPriority(-1)
          .transition(GitbackMotion.contentFade)
      }
      if let link = form.badgeLink, form.matches == .none {
        GitbackPoweredBy(link: link).frame(maxWidth: .infinity)
      }
      if form.action.takesEmail, form.result == nil {
        GitbackEmailField(
          placeholder: GitbackWords.supportEmailPlaceholder, text: $form.supportEmail, field: .supportEmail,
          focus: $focus
        )
        .disabled(form.isSending)
        .padding(.horizontal, 20)
        .frame(minHeight: 60)
        .background(theme.background, in: GitbackTheme.rounded(theme.wellRadius))
        .transition(GitbackMotion.contentFade)
      }
      if let line = form.errorLine {
        GitbackErrorLine(line: line)
          .padding(.horizontal, 16)
          .padding(.bottom, 4)
          .transition(GitbackMotion.contentFade)
      }
      GitbackComposer(form: form, focus: $focus)
    }
    .padding(.top, 8)
    .gitbackMoves(with: form)
  }
}
