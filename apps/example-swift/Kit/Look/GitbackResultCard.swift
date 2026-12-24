import SwiftUI

struct GitbackResultCard: View {
  @Bindable var form: GitbackForm
  let result: GitbackResult
  let focus: FocusState<GitbackField?>.Binding
  @Environment(\.gitbackTheme) private var theme
  @Environment(\.openURL) private var openURL

  var body: some View {
    switch result {
    case .post(let post): postCard(post)
    case .supportSent(let email, let mailed):
      GitbackWell(title: GitbackWords.messageSent) {
        Text(GitbackWords.supportSentLine(email, mailed: mailed))
          .gitbackText(.message)
          .foregroundStyle(theme.text)
          .padding(.top, 14)
      }
    }
  }

  private func postCard(_ post: GitbackPost) -> some View {
    GitbackWell(title: post.isHeld ? GitbackWords.held : GitbackWords.posted) {
      Text(post.title)
        .gitbackText(.field)
        .foregroundStyle(theme.text)
        .lineLimit(3)
        .padding(.top, 14)
      if let link = post.link {
        Button {
          openURL(link)
        } label: {
          HStack(spacing: 6) {
            Text(GitbackWords.viewPost)
            Image(systemName: "arrow.up.right").font(.system(size: 10, weight: .bold))
          }
        }
        .buttonStyle(GitbackButtonStyle(kind: .quiet))
        .accessibilityLabel(GitbackWords.viewPost)
        .accessibilityRemoveTraits(.isButton)
        .accessibilityAddTraits(.isLink)
        .padding(.top, 12)
        Rectangle().fill(theme.strongTint).frame(height: 1).padding(.top, 16)
      }
      if let email = post.savedEmail {
        savedEmail(email)
      } else {
        emailBox
      }
    }
  }

  private var emailBox: some View {
    HStack(spacing: 8) {
      GitbackEmailField(
        placeholder: GitbackWords.replyEmailPlaceholder, text: $form.replyEmail, field: .replyEmail, focus: focus
      )
      .disabled(form.isChangingReplyEmail)
      .onSubmit(save)
      Button(GitbackWords.save, action: save)
        .buttonStyle(GitbackBareButtonStyle())
        .gitbackText(.primary)
        .foregroundStyle(form.canSaveReplyEmail ? theme.accent : theme.muted.opacity(0.5))
        .padding(.horizontal, 10)
        .frame(minHeight: 44)
        .contentShape(.rect)
        .disabled(!form.canSaveReplyEmail)
    }
    .padding(.leading, 14)
    .padding(.trailing, 6)
    .background(theme.quietTint, in: GitbackTheme.rounded(theme.innerRadius))
    .padding(.top, 16)
    .transition(GitbackMotion.contentFade)
  }

  private func savedEmail(_ email: String) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(GitbackWords.repliesGoTo).gitbackText(.row).foregroundStyle(theme.muted)
      Text(email).gitbackText(.message).foregroundStyle(theme.text).padding(.top, 2)
      Button(GitbackWords.stopEmails) {
        Task { await form.stopEmails() }
      }
      .buttonStyle(GitbackButtonStyle(kind: .quiet))
      .disabled(form.isChangingReplyEmail)
      .padding(.top, 12)
    }
    .padding(.top, 16)
    .transition(GitbackMotion.contentFade)
  }

  private func save() {
    guard form.canSaveReplyEmail else { return }
    focus.wrappedValue = nil
    Task { await form.saveReplyEmail() }
  }
}
