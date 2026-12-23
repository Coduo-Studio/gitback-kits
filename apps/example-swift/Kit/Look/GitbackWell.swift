import Accessibility
import SwiftUI

struct GitbackWell<Content: View>: View {
  let title: String
  var close: (() -> Void)?
  @ViewBuilder let content: Content
  @Environment(\.gitbackTheme) private var theme

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(title)
        .gitbackText(.heading)
        .foregroundStyle(theme.text)
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        .accessibilityAddTraits(.isHeader)
        .padding(.leading, 20)
        .padding(.trailing, close == nil ? 20 : 60)
        .padding(.top, 20)
      GitbackFittingScroll {
        VStack(alignment: .leading, spacing: 0) { content }
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(.horizontal, 20)
          .padding(.bottom, 16)
      }
    }
    .overlay(alignment: .topTrailing) {
      if let close {
        GitbackCloseButton(close: close)
          .padding(.top, 19)
          .padding(.trailing, 16)
      }
    }
    .background(theme.background, in: GitbackTheme.rounded(theme.wellRadius))
  }
}

struct GitbackFittingScroll<Content: View>: View {
  @ViewBuilder let content: Content

  var body: some View {
    NoTallerThanContent {
      ScrollView(.vertical) { content }
        .scrollBounceBehavior(.basedOnSize)
        .scrollDismissesKeyboard(.never)
    }
  }
}

private nonisolated struct NoTallerThanContent: Layout {
  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let whole = subviews.first?.sizeThatFits(ProposedViewSize(width: proposal.width, height: nil)) ?? .zero
    return CGSize(width: proposal.width ?? whole.width, height: min(whole.height, proposal.height ?? .infinity))
  }

  func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    subviews.first?.place(at: bounds.origin, proposal: ProposedViewSize(bounds.size))
  }
}

struct GitbackErrorLine: View {
  let line: String
  @Environment(\.gitbackTheme) private var theme

  var body: some View {
    HStack(alignment: .top, spacing: 8) {
      Image(systemName: "exclamationmark.triangle")
        .font(.system(size: 15, weight: .medium))
        .frame(width: 18, height: 20)
        .accessibilityHidden(true)
      Text(line).gitbackText(.row)
    }
    .foregroundStyle(theme.text)
    .frame(maxWidth: .infinity, alignment: .leading)
    .fixedSize(horizontal: false, vertical: true)
    .onChange(of: line, initial: true) { AccessibilityNotification.Announcement(line).post() }
  }
}
