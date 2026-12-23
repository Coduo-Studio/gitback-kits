import SwiftUI

struct GitbackMatchRows: View {
  enum Place {
    case modal
    case page
  }

  private static let skeletonWidths: [CGFloat] = [150, 190, 120]

  let form: GitbackForm
  let place: Place
  @Environment(\.gitbackTheme) private var theme

  var body: some View {
    GitbackFittingScroll {
      VStack(spacing: place == .page ? 8 : 4) {
        switch form.matches {
        case .none: EmptyView()
        case .loading: skeletons
        case .loaded(let list):
          ForEach(list) { match in
            row {
              Text(match.title)
                .gitbackText(.row)
                .foregroundStyle(theme.text)
                .lineLimit(2)
                .frame(maxWidth: .infinity, alignment: .leading)
              voteButton(for: match)
            }
            .transition(GitbackMotion.contentFade)
          }
        }
      }
    }
    .clipShape(GitbackTheme.rounded(radius))
  }

  private var radius: CGFloat { place == .page ? theme.wellRadius : theme.rowRadius }

  private var skeletons: some View {
    VStack(spacing: place == .page ? 8 : 4) {
      ForEach(Self.skeletonWidths, id: \.self) { width in
        row {
          Capsule().fill(theme.strongTint).frame(width: width, height: 12)
          Spacer(minLength: 0)
          GitbackTheme.rounded(theme.radius).fill(theme.quietTint).frame(width: 78, height: 32)
        }
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(GitbackWords.lookingForMatches)
    .transition(GitbackMotion.contentFade)
  }

  private func row(@ViewBuilder content: () -> some View) -> some View {
    let edge: CGFloat = place == .page ? 10 : 8
    return HStack(spacing: 12, content: content)
      .padding(EdgeInsets(top: edge, leading: 20, bottom: edge, trailing: edge))
      .frame(minHeight: place == .page ? 52 : 48)
      .background(theme.background, in: GitbackTheme.rounded(radius))
  }

  private func voteButton(for match: GitbackMatch) -> some View {
    let isVoted = form.voted.contains(match.id)
    let count = match.votes.total
    return Button {
      Task { await form.toggleVote(on: match) }
    } label: {
      Text(isVoted ? GitbackWords.voted(count) : GitbackWords.vote(count)).monospacedDigit()
    }
    .buttonStyle(GitbackButtonStyle(kind: .vote(isOn: isVoted)))
    .fixedSize()
    .disabled(form.isSending)
    .accessibilityLabel(isVoted ? GitbackWords.takeBackVoteLabel(match.title) : GitbackWords.voteLabel(match.title))
    .accessibilityValue("\(count)")
  }
}
