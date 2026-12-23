enum GitbackFailure: Error, Equatable, Sendable {
  case refused
  case invalid
  case wrongKey
  case boardClosed
  case notFound
  case screenshotTooLarge
  case screenshotNotPNGOrJPEG
  case overLimit
  case server
  case offline

  init(status: Int) {
    self =
      switch status {
      case 400: .invalid
      case 401: .wrongKey
      case 403: .boardClosed
      case 404: .notFound
      case 413: .screenshotTooLarge
      case 415: .screenshotNotPNGOrJPEG
      case 429: .overLimit
      default: .server
      }
  }
}
