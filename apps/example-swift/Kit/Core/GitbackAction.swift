enum GitbackAction: CaseIterable, Hashable, Sendable {
  case bug
  case feedback
  case request
  case support

  var showsMatches: Bool { self == .request }
  var takesDetails: Bool { self != .support }
  var takesScreenshot: Bool { self != .support }
  var takesEmail: Bool { self == .support }
}
