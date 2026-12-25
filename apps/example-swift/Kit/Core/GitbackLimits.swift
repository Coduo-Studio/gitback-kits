import Foundation

enum GitbackLimits {
  static let title = 200
  static let post = 5000
  static let supportMessage = 10_000
  static let email = 254
  static let matchQuery = 500
  static let appVersion = 50
  static let shownMatches = 3
  static let sendTimeout: TimeInterval = 30

  static func isEmail(_ text: String) -> Bool {
    text.utf16.count <= email
      && text.wholeMatch(
        of: #/(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+\-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}/#
      ) != nil
  }

  static func cut(_ text: some StringProtocol, to limit: Int) -> String {
    var room = limit
    return String(
      text.prefix { character in
        room -= character.utf16.count
        return room >= 0
      })
  }

  static func cutInsertion(in new: String, replacing old: String, to limit: Int) -> String {
    let allowed = max(limit, old.utf16.count)
    guard new.utf16.count > allowed else { return new }
    let before = zip(new, old).prefix { $0 == $1 }.count
    let same = zip(new.reversed(), old.reversed()).prefix { $0 == $1 }.count
    let after = min(same, old.count - before, new.count - before)
    let head = new.prefix(before)
    let tail = new.suffix(after)
    let inserted = new.dropFirst(before).dropLast(after)
    return head + cut(inserted, to: allowed - head.utf16.count - tail.utf16.count) + tail
  }
}

struct GitbackDraft: Equatable, Sendable {
  private static let blankLine = "\n\n"

  var title = ""
  var details = ""

  var trimmedTitle: String { title.trimmingCharacters(in: .whitespacesAndNewlines) }
  var trimmedDetails: String { details.trimmingCharacters(in: .whitespacesAndNewlines) }

  var whole: String {
    trimmedDetails.isEmpty ? trimmedTitle : trimmedTitle + Self.blankLine + trimmedDetails
  }

  var titleOnOneLine: String {
    trimmedTitle.split(whereSeparator: \.isNewline)
      .map { $0.trimmingCharacters(in: .whitespaces) }
      .filter { !$0.isEmpty }
      .joined(separator: " ")
  }

  var postTitle: String { GitbackLimits.cut(titleOnOneLine, to: GitbackLimits.title) }
  var postBody: String { isTitleTooLong ? whole : trimmedDetails }

  func titleLimit(for action: GitbackAction) -> Int {
    switch action {
    case .feedback, .request: GitbackLimits.title
    case .bug: details.isEmpty ? GitbackLimits.post : roomBeside(details)
    case .support: GitbackLimits.supportMessage
    }
  }

  func detailsLimit(for action: GitbackAction) -> Int {
    action == .bug || isTitleTooLong ? roomBeside(title) : GitbackLimits.post
  }

  func fits(_ action: GitbackAction) -> Bool {
    switch action {
    case .feedback, .request: postBody.utf16.count <= GitbackLimits.post
    case .bug: whole.utf16.count <= GitbackLimits.post
    case .support: trimmedTitle.utf16.count <= GitbackLimits.supportMessage
    }
  }

  private var isTitleTooLong: Bool { trimmedTitle.utf16.count > GitbackLimits.title }

  private func roomBeside(_ other: String) -> Int {
    GitbackLimits.post - Self.blankLine.utf16.count - other.utf16.count
  }
}
