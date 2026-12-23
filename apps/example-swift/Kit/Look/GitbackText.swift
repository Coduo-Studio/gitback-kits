import SwiftUI

enum GitbackTextRole {
  case heading
  case field
  case message
  case email
  case details
  case row
  case cancel
  case primary
  case quiet
  case vote
  case tab
  case selectedTab

  fileprivate var size: CGFloat {
    switch self {
    case .heading: 22
    case .field, .message, .email: 17
    case .cancel, .primary: 16
    case .details, .row, .quiet, .tab, .selectedTab: 15
    case .vote: 14
    }
  }

  fileprivate var lineHeight: CGFloat {
    switch self {
    case .heading: 28
    case .field, .message: 24
    case .email: 22
    case .details: 21
    case .cancel, .primary, .row, .quiet, .tab, .selectedTab: 20
    case .vote: 18
    }
  }

  fileprivate var weight: Font.Weight {
    switch self {
    case .heading, .primary, .vote, .selectedTab: .semibold
    case .field, .cancel, .quiet, .tab: .medium
    case .message, .email, .details, .row: .regular
    }
  }

  fileprivate var style: Font.TextStyle {
    switch self {
    case .heading: .title2
    case .field, .message, .email: .body
    case .cancel, .primary: .callout
    case .details, .row, .quiet, .tab, .selectedTab: .subheadline
    case .vote: .footnote
    }
  }
}

private struct GitbackTextModifier: ViewModifier {
  private static let systemLineHeight: CGFloat = 1.193

  let role: GitbackTextRole
  @ScaledMetric private var size: CGFloat
  @Environment(\.gitbackTheme) private var theme

  init(role: GitbackTextRole) {
    self.role = role
    _size = ScaledMetric(wrappedValue: role.size, relativeTo: role.style)
  }

  func body(content: Content) -> some View {
    let leading = max(0, size * (role.lineHeight / role.size - Self.systemLineHeight))
    content
      .font(font.weight(role.weight))
      .lineSpacing(leading)
      .padding(.vertical, leading / 2)
  }

  private var font: Font {
    theme.fontName.map { Font.custom($0, fixedSize: size) } ?? Font.system(size: size)
  }
}

extension View {
  func gitbackText(_ role: GitbackTextRole) -> some View {
    modifier(GitbackTextModifier(role: role))
  }
}
