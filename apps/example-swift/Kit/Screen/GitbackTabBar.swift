import SwiftUI

struct GitbackTabBar: View {
  let form: GitbackForm
  @Environment(\.gitbackTheme) private var theme
  @Environment(\.colorScheme) private var colorScheme

  var body: some View {
    HStack(spacing: 0) {
      ForEach(form.actions, id: \.self) { action in
        tab(action, isSelected: action == form.action)
      }
    }
    .padding(4)
    .background(theme.strongTint, in: GitbackTheme.rounded(theme.radius))
    .disabled(form.isSending)
  }

  private func tab(_ action: GitbackAction, isSelected: Bool) -> some View {
    Button {
      form.action = action
    } label: {
      Text(GitbackWords.tab(of: action))
        .gitbackText(isSelected ? .selectedTab : .tab)
        .foregroundStyle(theme.text)
        .lineLimit(1)
        .minimumScaleFactor(0.35)
        .padding(.horizontal, 4)
        .frame(maxWidth: .infinity, minHeight: 36)
        .background { if isSelected { selectedFill } }
        .contentShape(Rectangle().inset(by: -4))
    }
    .buttonStyle(GitbackBareButtonStyle())
    .accessibilityAddTraits(isSelected ? .isSelected : [])
  }

  private var selectedFill: some View {
    let shape = GitbackTheme.rounded(max(theme.radius - 4, 4))
    return shape
      .fill(theme.background)
      .overlay { if colorScheme == .dark { shape.fill(theme.text.opacity(0.22)) } }
      .shadow(color: .black.opacity(0.12), radius: 1.5, y: 1)
  }
}
