enum GitbackWords {
  static let pageTitle = "Feedback & Support"
  static let shakeToReport = "Shake to report a bug"

  static let detailsPlaceholder = "Details (optional)"
  static let supportEmailPlaceholder = "Your email"
  static let replyEmailPlaceholder = "Email for replies"

  static let addScreenshot = "Add screenshot"
  static let screenshot = "Screenshot"
  static let removeScreenshot = "Remove screenshot"
  static let lookingForMatches = "Looking for matches"

  static let close = "Close"
  static let cancel = "Cancel"
  static let send = "Send"
  static let sending = "Sending"
  static let done = "Done"
  static let save = "Save"

  static let poweredBy = "Powered by"
  static let gitbackName = "Gitback.us"

  static let posted = "Posted"
  static let held = "Held for review"
  static let messageSent = "Message sent"
  static let viewPost = "View post"
  static let repliesGoTo = "Replies go to"
  static let stopEmails = "Stop emails"

  static let refused = "Couldn't post this. Try rewording it."
  static let overLimit = "Couldn't post this right now. Try again later."
  static let offline = "Couldn't send. Try again."

  static func vote(_ count: Int) -> String { "Vote \(count)" }
  static func voted(_ count: Int) -> String { "Voted \(count)" }
  static func voteLabel(_ title: String) -> String { "Vote on \(title)" }
  static func takeBackVoteLabel(_ title: String) -> String { "Take back Vote on \(title)" }
  static func wellReplyTo(_ email: String) -> String { "We'll reply to \(email)." }
  static let notMailed = "We couldn't email you a confirmation."
  static func supportSentLine(_ email: String, mailed: Bool) -> String {
    mailed ? wellReplyTo(email) : "\(wellReplyTo(email)) \(notMailed)"
  }

  static func title(of action: GitbackAction) -> String {
    switch action {
    case .bug: "Report a bug"
    case .feedback: "Send feedback"
    case .request: "Request a feature"
    case .support: "Contact support"
    }
  }

  static func tab(of action: GitbackAction) -> String {
    switch action {
    case .bug: "Bug"
    case .feedback: "Feedback"
    case .request: "Request"
    case .support: "Support"
    }
  }

  static func placeholder(of action: GitbackAction) -> String {
    switch action {
    case .bug: "What went wrong?"
    case .feedback: "What is on your mind?"
    case .request: "What would you like to do?"
    case .support: "How can we help?"
    }
  }

  static func line(for failure: GitbackFailure) -> String {
    switch failure {
    case .refused: refused
    case .overLimit: overLimit
    case .invalid, .wrongKey, .boardClosed, .notFound, .screenshotTooLarge, .screenshotNotPNGOrJPEG, .server, .offline: offline
    }
  }
}
