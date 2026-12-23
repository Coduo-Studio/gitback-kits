import Foundation

enum ExampleBoard {
  static let publishableKey = "gb_pk_your_publishable_key"

  static var client: GitbackClient {
    let environment = ProcessInfo.processInfo.environment
    return GitbackClient(
      key: environment["GITBACK_KEY"] ?? publishableKey,
      baseURL: environment["GITBACK_BASE_URL"].flatMap { URL(string: $0) } ?? GitbackClient.gitbackURL)
  }
}
