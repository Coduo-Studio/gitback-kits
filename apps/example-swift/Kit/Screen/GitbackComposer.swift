import SwiftUI

struct GitbackComposer: View {
  @Bindable var form: GitbackForm
  let focus: FocusState<GitbackField?>.Binding
  @State private var isPicking = false
  @Environment(\.gitbackTheme) private var theme

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      if form.showsScreenshot {
        GitbackThumbnail(form: form)
          .padding(EdgeInsets(top: 12, leading: 12, bottom: 8, trailing: 12))
          .transition(GitbackMotion.contentFade)
      }
      HStack(alignment: .bottom, spacing: 4) {
        words
        if form.action.takesScreenshot {
          GitbackScreenshotButton(form: form, kind: .round, isPicking: $isPicking) {
            Image(systemName: "photo").font(.system(size: 18, weight: .medium))
          }
          .transition(GitbackMotion.contentFade)
        }
        sendButton
      }
    }
    .padding(8)
    .background(theme.background, in: GitbackTheme.rounded(theme.wellRadius))
    .gitbackPhotoPicker(isPicking: $isPicking, form: form)
  }

  private var words: some View {
    VStack(alignment: .leading, spacing: 4) {
      GitbackTextField(
        placeholder: GitbackWords.placeholder(of: form.action), text: $form.title, field: .title, focus: focus,
        role: .field, lines: 1...6, onReturn: form.action.takesDetails ? { focus.wrappedValue = .details } : nil)
      if form.action.takesDetails {
        GitbackTextField(
          placeholder: GitbackWords.detailsPlaceholder, text: $form.details, field: .details, focus: focus,
          role: .details, lines: 1...5
        )
        .transition(GitbackMotion.contentFade)
      }
    }
    .disabled(form.isSending)
    .padding(EdgeInsets(top: 8, leading: 12, bottom: 8, trailing: 8))
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private var sendButton: some View {
    Button {
      focus.wrappedValue = nil
      Task { await form.send() }
    } label: {
      Image(systemName: "arrow.up").font(.system(size: 18, weight: .bold))
    }
    .buttonStyle(GitbackButtonStyle(kind: .roundPrimary, isBusy: form.isSending))
    .disabled(!form.canSend)
    .accessibilityLabel(form.isSending ? GitbackWords.sending : GitbackWords.send)
  }
}
