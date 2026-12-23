import Foundation

enum GitbackInstall {
  static let idKey = "gitback.installId"
  static let votedKey = "gitback.votedIds"

  static func id(in defaults: UserDefaults) -> String {
    if let existing = defaults.string(forKey: idKey) { return existing }
    let made = UUID().uuidString
    defaults.set(made, forKey: idKey)
    return made
  }

  static func votedIds(in defaults: UserDefaults) -> Set<String> {
    Set(defaults.stringArray(forKey: votedKey) ?? [])
  }

  static func remember(isVoted: Bool, on subjectId: String, in defaults: UserDefaults) {
    var ids = votedIds(in: defaults)
    if isVoted {
      ids.insert(subjectId)
    } else {
      ids.remove(subjectId)
    }
    defaults.set(ids.sorted(), forKey: votedKey)
  }
}
