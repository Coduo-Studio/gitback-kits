import SwiftUI

struct GitbackOpening: Identifiable, Equatable {
  let id = UUID()
  let action: GitbackAction
  var screenshot: Data?

  init(_ action: GitbackAction, screenshot: Data? = nil) {
    self.action = action
    self.screenshot = screenshot
  }
}

extension View {
  func gitbackModals(_ opening: Binding<GitbackOpening?>, client: GitbackClient) -> some View {
    modifier(GitbackModals(opening: opening, client: client))
  }
}

private struct GitbackModals: ViewModifier {
  @Binding var opening: GitbackOpening?
  let client: GitbackClient
  @State private var presented: GitbackOpening?

  func body(content: Content) -> some View {
    content
      .onChange(of: opening, initial: true) { _, next in
        var withoutTheSystemSlide = Transaction()
        withoutTheSystemSlide.disablesAnimations = true
        withTransaction(withoutTheSystemSlide) { presented = next }
      }
      .fullScreenCover(item: $presented) { shown in
        GitbackModal(
          form: GitbackForm(
            client: client, actions: [shown.action], opensOn: shown.action, screenshot: shown.screenshot)
        ) {
          opening = nil
        }
        .presentationBackground(.clear)
      }
  }
}
