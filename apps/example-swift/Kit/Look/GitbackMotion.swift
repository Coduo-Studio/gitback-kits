import SwiftUI

enum GitbackMotion {
  static let closedScale: CGFloat = 0.96
  static let open = Animation.easeOut(duration: 0.2)
  static let close = Animation.easeIn(duration: 0.2)
  static var contentFade: AnyTransition { .opacity.animation(.easeInOut(duration: 0.15)) }

  static func move(reduceMotion: Bool) -> Animation {
    reduceMotion ? .easeInOut(duration: 0.2) : .spring(response: 0.35, dampingFraction: 1)
  }
}

struct GitbackArrangement: Equatable {
  let action: GitbackAction
  let isLoadingMatches: Bool
  let matchIds: [String]
  let showsScreenshot: Bool
  let errorLine: String?
  let result: GitbackResult?
}

extension GitbackForm {
  var arrangement: GitbackArrangement {
    var ids: [String] = []
    if case .loaded(let list) = matches { ids = list.map(\.id) }
    return GitbackArrangement(
      action: action, isLoadingMatches: matches == .loading, matchIds: ids,
      showsScreenshot: showsScreenshot, errorLine: errorLine, result: result)
  }
}

private struct GitbackMoves: ViewModifier {
  let form: GitbackForm
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    content.animation(GitbackMotion.move(reduceMotion: reduceMotion), value: form.arrangement)
  }
}

extension View {
  func gitbackMoves(with form: GitbackForm) -> some View {
    modifier(GitbackMoves(form: form))
  }
}
