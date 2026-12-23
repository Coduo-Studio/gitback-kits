import SwiftUI

enum GitbackField: Hashable {
  case title
  case details
  case supportEmail
  case replyEmail
}

struct GitbackTextField: View {
  let placeholder: String
  @Binding var text: String
  let field: GitbackField
  let focus: FocusState<GitbackField?>.Binding
  let role: GitbackTextRole
  var lines: ClosedRange<Int>?
  var onReturn: (() -> Void)?

  @State private var typed = ""
  @Environment(\.gitbackTheme) private var theme
  @Environment(\.isEnabled) private var isEnabled

  var body: some View {
    TextField(
      placeholder, text: $typed, prompt: Text(placeholder).foregroundStyle(theme.muted),
      axis: lines == nil ? .horizontal : .vertical
    )
    .lineLimit(lines ?? 1...1)
    .textFieldStyle(.plain)
    .gitbackText(role)
    .foregroundStyle(isEnabled ? theme.text : theme.muted)
    .tint(theme.accent)
    .focused(focus, equals: field)
    .onChange(of: typed) { old, new in
      if let onReturn, let kept = withoutReturn(new, after: old) {
        typed = kept
        onReturn()
        return
      }
      text = new
      if text != new { typed = text }
    }
    .onChange(of: text, initial: true) { _, new in
      if typed != new { typed = new }
    }
  }

  private func withoutReturn(_ new: String, after old: String) -> String? {
    guard new.count(where: \.isNewline) == old.count(where: \.isNewline) + 1 else { return nil }
    let same = zip(new.reversed(), old.reversed()).prefix { $0 == $1 }.count
    let head = new.dropLast(same)
    guard head.last?.isNewline == true else { return nil }
    return String(head.dropLast()) + new.suffix(same)
  }
}

struct GitbackEmailField: View {
  let placeholder: String
  @Binding var text: String
  let field: GitbackField
  let focus: FocusState<GitbackField?>.Binding

  var body: some View {
    GitbackTextField(placeholder: placeholder, text: $text, field: field, focus: focus, role: .email)
      .keyboardType(.emailAddress)
      .textContentType(.emailAddress)
      .textInputAutocapitalization(.never)
      .autocorrectionDisabled()
      .submitLabel(.done)
      .frame(maxWidth: .infinity, minHeight: 44)
      .contentShape(.rect)
      .onTapGesture { focus.wrappedValue = field }
  }
}
