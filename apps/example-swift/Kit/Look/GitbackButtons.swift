import SwiftUI

enum GitbackButtonKind: Equatable {
  case primary
  case cancel
  case quiet
  case close
  case round
  case roundPrimary
  case vote(isOn: Bool)
}

struct GitbackButtonStyle: ButtonStyle {
  let kind: GitbackButtonKind
  var isBusy = false

  func makeBody(configuration: Configuration) -> some View {
    GitbackButtonBody(kind: kind, isBusy: isBusy, label: configuration.label, isPressed: configuration.isPressed)
  }
}

struct GitbackBareButtonStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.opacity(configuration.isPressed ? 0.5 : 1)
  }
}

private struct GitbackButtonBody<Label: View>: View {
  private static var tapArea: CGFloat { 44 }

  let kind: GitbackButtonKind
  let isBusy: Bool
  let label: Label
  let isPressed: Bool
  @Environment(\.gitbackTheme) private var theme
  @Environment(\.isEnabled) private var isEnabled

  var body: some View {
    ZStack {
      label.opacity(isBusy ? 0 : 1)
      if isBusy { ProgressView().tint(theme.background) }
    }
    .gitbackText(textRole)
    .lineLimit(1)
    .padding(.horizontal, sidePadding)
    .frame(minWidth: minWidth, maxWidth: fillsWidth ? .infinity : nil, minHeight: height)
    .modifier(GitbackSurface(kind: kind, isPressed: isPressed, isInteractive: isEnabled))
    .opacity(opacity)
    .contentShape(Rectangle().inset(by: min(0, (height - Self.tapArea) / 2)))
  }

  private var textRole: GitbackTextRole {
    switch kind {
    case .primary, .roundPrimary: .primary
    case .cancel: .cancel
    case .quiet, .close, .round: .quiet
    case .vote: .vote
    }
  }

  private var height: CGFloat {
    switch kind {
    case .primary, .cancel, .round, .roundPrimary: 44
    case .quiet: 36
    case .vote: 32
    case .close: 30
    }
  }

  private var minWidth: CGFloat? {
    switch kind {
    case .round, .roundPrimary, .close: height
    case .vote: 78
    case .primary, .cancel, .quiet: nil
    }
  }

  private var sidePadding: CGFloat {
    switch kind {
    case .quiet: 14
    case .vote, .primary, .cancel: 12
    case .close, .round, .roundPrimary: 0
    }
  }

  private var fillsWidth: Bool { kind == .primary || kind == .cancel }

  private var opacity: Double {
    if isEnabled || isBusy { return 1 }
    return switch kind {
    case .primary, .round, .roundPrimary: 0.35
    case .cancel, .quiet, .close, .vote: 0.5
    }
  }
}

private struct GitbackSurface: ViewModifier {
  let kind: GitbackButtonKind
  let isPressed: Bool
  let isInteractive: Bool
  @Environment(\.gitbackTheme) private var theme

  func body(content: Content) -> some View {
    if #available(iOS 26, *), theme.usesGlassWhereAvailable {
      content
        .foregroundStyle(isAccented ? theme.background : theme.text)
        .glassEffect(.regular.tint(isAccented ? theme.accent : nil).interactive(isInteractive), in: shape)
    } else {
      content
        .foregroundStyle(isFilled ? theme.background : flatInk)
        .background(flatFill, in: shape)
        .overlay { if isVote { shape.strokeBorder(theme.accent, lineWidth: 1) } }
        .scaleEffect(isPressed ? 0.97 : 1)
    }
  }

  private var shape: RoundedRectangle {
    GitbackTheme.rounded(kind == .close ? 15 : theme.radius)
  }

  private var isVote: Bool {
    if case .vote = kind { true } else { false }
  }

  private var isAccented: Bool {
    switch kind {
    case .primary, .roundPrimary, .vote(isOn: true): true
    case .cancel, .quiet, .close, .round, .vote(isOn: false): false
    }
  }

  private var isFilled: Bool { isAccented || (isVote && isPressed) }

  private var flatInk: Color {
    if isVote { return theme.accent }
    return kind == .close ? theme.muted : theme.text
  }

  private var flatFill: Color {
    if isFilled { return theme.accent }
    return switch kind {
    case .cancel, .close: theme.strongTint
    case .quiet, .round: theme.quietTint
    case .primary, .roundPrimary, .vote: .clear
    }
  }
}

struct GitbackCloseButton: View {
  let close: () -> Void

  var body: some View {
    Button(action: close) {
      Image(systemName: "xmark").font(.system(size: 11, weight: .bold))
    }
    .buttonStyle(GitbackButtonStyle(kind: .close))
    .accessibilityLabel(GitbackWords.close)
  }
}
