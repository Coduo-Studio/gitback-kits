import SwiftUI

struct GitbackModal: View {
  private static let edgeClearance: CGFloat = 56
  private static let keyboardGap: CGFloat = 16
  private static let tallestInsetWithoutKeyboard: CGFloat = 120

  @State private var form: GitbackForm
  @State private var isShown = false
  @State private var isPicking = false
  @FocusState private var focus: GitbackField?
  private let opensKeyboard: Bool
  private let onClosed: () -> Void
  @Environment(\.gitbackTheme) private var theme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  init(form: GitbackForm, opensKeyboard: Bool = true, onClosed: @escaping () -> Void) {
    _form = State(initialValue: form)
    self.opensKeyboard = opensKeyboard
    self.onClosed = onClosed
  }

  var body: some View {
    GeometryReader { stage in
      let safe = stage.safeAreaInsets
      let isAboveKeyboard = safe.bottom > Self.tallestInsetWithoutKeyboard
      let clearance = max(Self.edgeClearance, safe.top, isAboveKeyboard ? 0 : safe.bottom)
      shell
        .frame(maxWidth: 400)
        .padding(.horizontal, 24)
        .padding(.top, clearance - safe.top)
        .padding(.bottom, isAboveKeyboard ? Self.keyboardGap : clearance - safe.bottom)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: isAboveKeyboard ? .bottom : .center)
    }
    .background {
      Color.black.opacity(0.4)
        .ignoresSafeArea()
        .opacity(isShown ? 1 : 0)
        .onTapGesture(perform: close)
        .accessibilityHidden(true)
    }
    .onAppear { withAnimation(GitbackMotion.open) { isShown = true } }
    .task { if opensKeyboard { focus = .title } }
  }

  private var shell: some View {
    VStack(spacing: 0) {
      if let result = form.result {
        GitbackResultCard(form: form, result: result, focus: $focus)
          .transition(GitbackMotion.contentFade)
        errorLine
        footer {
          Button(GitbackWords.done, action: close).buttonStyle(GitbackButtonStyle(kind: .primary))
        }
      } else {
        if form.matches != .none {
          GitbackMatchRows(form: form, place: .modal)
            .padding(.bottom, 8)
            .layoutPriority(-1)
            .transition(GitbackMotion.contentFade)
        }
        writingWell
          .transition(GitbackMotion.contentFade)
        errorLine
        footer {
          Button(form.closeLabel, action: close)
            .buttonStyle(GitbackButtonStyle(kind: .cancel))
            .disabled(form.isSending)
          Button(GitbackWords.send, action: send)
            .buttonStyle(GitbackButtonStyle(kind: .primary, isBusy: form.isSending))
            .disabled(!form.canSend)
            .accessibilityLabel(form.isSending ? GitbackWords.sending : GitbackWords.send)
        }
        GitbackPoweredBy(link: URL(string: "https://gitback.us/?ref=acme/app")!)
          .frame(maxWidth: .infinity, alignment: form.action == .support ? .center : .leading)
          .padding(.top, 6)
          .padding(.horizontal, 18)
      }
    }
    .padding(GitbackTheme.shellPadding)
    .padding(.bottom, 12 - GitbackTheme.shellPadding)
    .background {
      let shape = GitbackTheme.rounded(theme.shellRadius)
      GitbackInsetFill(shape: shape)
        .overlay { shape.strokeBorder(theme.strongTint, lineWidth: 0.5) }
        .compositingGroup()
        .shadow(color: .black.opacity(0.25), radius: 12, y: 12)
    }
    .gitbackMoves(with: form)
    .gitbackPhotoPicker(isPicking: $isPicking, form: form)
    .opacity(isShown ? 1 : 0)
    .scaleEffect(isShown || reduceMotion ? 1 : GitbackMotion.closedScale)
    .accessibilityAddTraits(.isModal)
    .accessibilityAction(.escape, close)
  }

  private var writingWell: some View {
    GitbackWell(title: GitbackWords.title(of: form.action), close: close) {
      if form.action.takesDetails {
        GitbackTextField(
          placeholder: GitbackWords.placeholder(of: form.action), text: $form.title, field: .title, focus: $focus,
          role: .field, lines: 1...6, onReturn: { focus = .details }
        )
        .padding(.top, 14)
        GitbackTextField(
          placeholder: GitbackWords.detailsPlaceholder, text: $form.details, field: .details, focus: $focus,
          role: .details, lines: 2...5
        )
        .padding(.top, 6)
      } else {
        GitbackTextField(
          placeholder: GitbackWords.placeholder(of: form.action), text: $form.title, field: .title, focus: $focus,
          role: .message, lines: 3...8
        )
        .padding(.top, 14)
      }
      attachment.padding(.top, 12)
    }
    .disabled(form.isSending)
  }

  @ViewBuilder
  private var attachment: some View {
    if form.action.takesEmail {
      GitbackEmailField(
        placeholder: GitbackWords.supportEmailPlaceholder, text: $form.supportEmail, field: .supportEmail,
        focus: $focus
      )
      .padding(.horizontal, 14)
      .background(theme.quietTint, in: GitbackTheme.rounded(theme.innerRadius))
    } else if form.showsScreenshot {
      GitbackThumbnail(form: form).transition(GitbackMotion.contentFade)
    } else {
      GitbackScreenshotButton(form: form, kind: .quiet, isPicking: $isPicking) {
        HStack(spacing: 6) {
          GitbackPhotoGlyph(size: 18)
          Text(GitbackWords.addScreenshot)
        }
        .padding(.leading, -2)
      }
      .transition(GitbackMotion.contentFade)
    }
  }

  @ViewBuilder
  private var errorLine: some View {
    if let line = form.errorLine {
      GitbackErrorLine(line: line)
        .padding(.top, 12)
        .padding(.horizontal, 18)
        .transition(GitbackMotion.contentFade)
    }
  }

  private func footer(@ViewBuilder buttons: () -> some View) -> some View {
    HStack(spacing: 14, content: buttons)
      .padding(.top, 12)
      .padding(.horizontal, 18)
  }

  private func send() {
    focus = nil
    Task { await form.send() }
  }

  private func close() {
    guard !form.isSending, isShown else { return }
    focus = nil
    withAnimation(GitbackMotion.close) { isShown = false } completion: { onClosed() }
  }
}
