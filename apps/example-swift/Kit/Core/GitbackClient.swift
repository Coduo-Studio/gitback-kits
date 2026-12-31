import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

typealias GitbackTransport = @Sendable (URLRequest) async throws -> (Data, URLResponse)

struct GitbackVotes: Codable, Equatable, Sendable {
  var web: Int
  var app: Int

  var total: Int { web + app }
}

struct GitbackMatch: Decodable, Equatable, Identifiable, Sendable {
  let id: String
  let title: String
  var votes: GitbackVotes
}

enum GitbackFeedbackKind: String, Sendable {
  case feature
  case feedback
}

enum GitbackReceipt: Equatable, Sendable {
  case posted(id: String, link: URL?)
  case held(id: String)
}

struct GitbackClient: Sendable {
  static let gitbackURL = URL(string: "https://gitback.us")!

  let installId: String
  private let key: String
  private let baseURL: URL
  private let appVersion: String
  private let transport: GitbackTransport

  init(
    key: String,
    baseURL: URL = Self.gitbackURL,
    defaults: UserDefaults = .standard,
    appVersion: String = Self.bundleVersion,
    transport: @escaping GitbackTransport = { try await URLSession.shared.data(for: $0) }
  ) {
    self.key = key
    self.baseURL = baseURL
    self.appVersion = GitbackLimits.cut(appVersion, to: GitbackLimits.appVersion)
    self.transport = transport
    installId = GitbackInstall.id(in: defaults)
  }

  static var bundleVersion: String {
    Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0"
  }

  static var osVersion: String {
    let version = ProcessInfo.processInfo.operatingSystemVersion
    return "iOS \(version.majorVersion).\(version.minorVersion).\(version.patchVersion)"
  }

  func matches(for text: String) async throws(GitbackFailure) -> [GitbackMatch] {
    var request = request("GET", "feedback/matches")
    request.url = request.url.map { Self.url($0, asking: GitbackLimits.cut(text, to: GitbackLimits.matchQuery)) }
    return try await answer(to: request, as: MatchesAnswer.self).matches
  }

  func vote(on subjectId: String) async throws(GitbackFailure) -> GitbackVotes {
    try await answer(to: request("POST", "votes", ["subjectId": subjectId]), as: VoteAnswer.self).votes
  }

  func unvote(on subjectId: String) async throws(GitbackFailure) -> GitbackVotes {
    try await answer(to: request("DELETE", "votes", ["subjectId": subjectId]), as: VoteAnswer.self).votes
  }

  func postFeedback(
    _ kind: GitbackFeedbackKind, title: String, body: String, screenshot: Data?
  ) async throws(GitbackFailure) -> GitbackReceipt {
    let fields = ["kind": kind.rawValue, "title": title, "body": body]
    return try await receipt(for: request("POST", "feedback", fields, screenshot: screenshot))
  }

  func reportBug(_ text: String, screenshot: Data?) async throws(GitbackFailure) -> GitbackReceipt {
    let fields = ["text": text, "appVersion": appVersion, "os": Self.osVersion]
    return try await receipt(for: request("POST", "bugs", fields, screenshot: screenshot))
  }

  @discardableResult
  func contactSupport(message: String, email: String) async throws(GitbackFailure) -> Bool {
    try await answer(to: request("POST", "support", ["message": message, "email": email]), as: SupportAnswer.self).mailed
  }

  func addEmail(_ email: String, toPost postId: String) async throws(GitbackFailure) {
    _ = try await send(request("POST", "feedback/email", ["postId": postId, "email": email]))
  }

  func removeEmail(fromPost postId: String) async throws(GitbackFailure) {
    _ = try await send(request("DELETE", "feedback/email", ["postId": postId]))
  }

  func badgeLink() async -> URL? {
    guard let badge = try? await answer(to: request("GET", "badge"), as: BadgeAnswer.self) else { return nil }
    guard let link = badge.href.flatMap({ URL(string: $0) }), link.scheme == "https" else { return nil }
    return link
  }

  private func receipt(for request: URLRequest) async throws(GitbackFailure) -> GitbackReceipt {
    let post = try await answer(to: request, as: PostAnswer.self)
    switch post.status {
    case .dropped: throw .refused
    case .held: return .held(id: post.id)
    case .written: return .posted(id: post.id, link: post.link.flatMap { URL(string: $0) })
    }
  }

  private func answer<Answer: Decodable>(
    to request: URLRequest, as _: Answer.Type
  ) async throws(GitbackFailure) -> Answer {
    let data = try await send(request)
    guard let answer = try? JSONDecoder().decode(Answer.self, from: data) else { throw .server }
    return answer
  }

  private func send(_ request: URLRequest) async throws(GitbackFailure) -> Data {
    guard let (data, response) = try? await transport(request) else { throw .offline }
    guard let status = (response as? HTTPURLResponse)?.statusCode else { throw .server }
    guard (200..<300).contains(status) else { throw GitbackFailure(status: status) }
    return data
  }

  private func request(_ method: String, _ path: String) -> URLRequest {
    var request = URLRequest(url: baseURL.appending(path: "api/v1/\(path)"))
    request.httpMethod = method
    request.timeoutInterval = GitbackLimits.sendTimeout
    request.setValue("Bearer \(key)", forHTTPHeaderField: "Authorization")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    return request
  }

  private func request(
    _ method: String, _ path: String, _ fields: [String: String], screenshot: Data? = nil
  ) -> URLRequest {
    var request = request(method, path)
    let signed = fields.merging(["installId": installId]) { field, _ in field }
    if let screenshot {
      let boundary = "gitback-\(UUID().uuidString)"
      request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
      request.httpBody = Self.form(signed, screenshot: screenshot, boundary: boundary)
    } else {
      request.setValue("application/json", forHTTPHeaderField: "Content-Type")
      request.httpBody = try? JSONEncoder().encode(signed)
    }
    return request
  }

  private static func url(_ url: URL, asking text: String) -> URL {
    var components = URLComponents(url: url, resolvingAgainstBaseURL: false)
    components?.queryItems = [URLQueryItem(name: "q", value: text)]
    let plusSignsKept = components?.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
    components?.percentEncodedQuery = plusSignsKept
    return components?.url ?? url
  }

  private static func form(_ fields: [String: String], screenshot: Data, boundary: String) -> Data {
    let opening = "--\(boundary)\r\nContent-Disposition: form-data; "
    let isPNG = screenshot.starts(with: [0x89, 0x50, 0x4E, 0x47])
    let (file, type) = isPNG ? ("screenshot.png", "image/png") : ("screenshot.jpg", "image/jpeg")
    var body = Data()
    for (name, value) in fields {
      body.append(Data("\(opening)name=\"\(name)\"\r\n\r\n\(value)\r\n".utf8))
    }
    body.append(Data("\(opening)name=\"screenshot\"; filename=\"\(file)\"\r\nContent-Type: \(type)\r\n\r\n".utf8))
    body.append(screenshot)
    body.append(Data("\r\n--\(boundary)--\r\n".utf8))
    return body
  }

  private struct MatchesAnswer: Decodable {
    let matches: [GitbackMatch]
  }

  private struct BadgeAnswer: Decodable {
    let href: String?
  }

  private struct SupportAnswer: Decodable {
    let mailed: Bool
  }

  private struct VoteAnswer: Decodable {
    let votes: GitbackVotes
  }

  private struct PostAnswer: Decodable {
    enum Status: String, Decodable {
      case written
      case held
      case dropped
    }

    let id: String
    let status: Status
    let link: String?
  }
}
