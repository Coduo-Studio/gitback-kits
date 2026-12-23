import SwiftUI
import UIKit

nonisolated struct GitbackTheme: Sendable {
  var background = Color(uiColor: .secondarySystemGroupedBackground)
  var text = Color(uiColor: .label)
  var accent = Color(uiColor: .systemBlue)
  var muted = Color(uiColor: Self.systemMuted)
  var radius: CGFloat = 22
  var fontName: String?
  var usesGlassWhereAvailable = true

  private static let systemMuted = UIColor { traits in
    traits.userInterfaceStyle == .dark
      ? UIColor(red: 0x98 / 255, green: 0x98 / 255, blue: 0x9D / 255, alpha: 1)
      : UIColor(red: 0x6C / 255, green: 0x6C / 255, blue: 0x70 / 255, alpha: 1)
  }
}

nonisolated extension GitbackTheme {
  static let shellPadding: CGFloat = 8

  var quietTint: Color { text.opacity(0.06) }
  var strongTint: Color { text.opacity(0.1) }
  var wellRadius: CGFloat { radius + Self.shellPadding }
  var shellRadius: CGFloat { wellRadius + Self.shellPadding }
  var rowRadius: CGFloat { min(wellRadius, 24) }
  var innerRadius: CGFloat { max(radius - 8, 6) }

  static func rounded(_ radius: CGFloat) -> RoundedRectangle {
    RoundedRectangle(cornerRadius: radius, style: .circular)
  }
}

extension EnvironmentValues {
  @Entry var gitbackTheme = GitbackTheme()
}

struct GitbackInsetFill<S: Shape>: View {
  let shape: S
  @Environment(\.gitbackTheme) private var theme
  @Environment(\.colorScheme) private var colorScheme

  var body: some View {
    shape
      .fill(theme.background)
      .overlay { shape.fill(.black.opacity(colorScheme == .dark ? 0.45 : 0.06)) }
  }
}
