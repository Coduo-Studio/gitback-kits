import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
@testable import GitbackKitCore

struct SentFile: Equatable, Sendable {
  let name: String
  let type: String
  let data: Data
}

struct SentCall: Equatable, Sendable {
  let method: String
  let path: String
  let authorization: String?
  var query: String?
  var fields: [String: String] = [:]
  var file: SentFile?
}

actor FakeBoard {
  static let key = "gb_pk_test"
  static let origin = URL(string: "https://board.gitback.test")!
  static let postLink = "https://gitback.us/b/your-org/your-repo/12"
  private static let screenshotLimit = 5 * 1024 * 1024

  private(set) var calls: [SentCall] = []
  private(set) var contractProblems: [String] = []
  private(set) var emails: [String: String] = [:]
  private var items: [(id: String, title: String, webVotes: Int)] = []
  private var voters: [String: Set<String>] = [:]
  private var postsMade = 0
  private var postStatus = "written"
  private var supportMailed = true
  private var badgeHref: String? = "https://gitback.us/?ref=your-org/your-repo"
  private var failingStatus: Int?
  private var rawAnswer: String?
  private var isOffline = false
  private var isHoldingAnswers = false
  private var heldAnswers: [CheckedContinuation<Void, Never>] = []
  private var arrivals: [CheckedContinuation<Void, Never>] = []

  func add(_ id: String, _ title: String, webVotes: Int = 0) {
    items.append((id, title, webVotes))
  }

  func answerPosts(as status: String) { postStatus = status }
  func answerSupport(mailed: Bool) { supportMailed = mailed }
  func answerBadge(_ href: String?) { badgeHref = href }
  func fail(with status: Int?) { failingStatus = status }
  func answer(raw: String) { rawAnswer = raw }
  func goOffline(_ offline: Bool = true) { isOffline = offline }
  func holdAnswers() { isHoldingAnswers = true }

  func releaseAnswers() {
    isHoldingAnswers = false
    heldAnswers.forEach { $0.resume() }
    heldAnswers = []
  }

  func untilACallIsHeld() async {
    guard heldAnswers.isEmpty else { return }
    await withCheckedContinuation { arrivals.append($0) }
  }

  nonisolated var transport: GitbackTransport {
    { request in try await self.receive(request) }
  }

  private func receive(_ request: URLRequest) async throws -> (Data, URLResponse) {
    let call = Self.read(request)
    calls.append(call)
    if isHoldingAnswers {
      await withCheckedContinuation {
        heldAnswers.append($0)
        arrivals.forEach { $0.resume() }
        arrivals = []
      }
    }
    if isOffline { throw URLError(.notConnectedToInternet) }
    let (status, body) = try answer(to: call)
    let data = try rawAnswer.map { Data($0.utf8) } ?? JSONSerialization.data(withJSONObject: body)
    let response = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!
    return (data, response)
  }

  private func answer(to call: SentCall) throws -> (Int, [String: Any]) {
    let isSupport = call.path == "/api/v1/support"
    func error(_ status: Int, code: String = "invalid") throws -> (Int, [String: Any]) {
      let body = isSupport ? ["error": "No", "code": code] : ["error": "No"]
      return try checked(status, body, as: isSupport ? "SupportError" : "Error")
    }
    guard call.authorization == "Bearer \(Self.key)" else { return try error(401, code: "unauthorized") }
    if let failingStatus { return try error(failingStatus) }
    if call.path == "/api/v1/feedback/matches" { return try matches(for: call.query ?? "") }
    if call.path == "/api/v1/badge" { return try checked(200, ["href": badgeHref ?? NSNull()], as: "BadgeResponse") }

    let requests = [
      "/api/v1/feedback": "FeedbackRequest", "/api/v1/bugs": "BugRequest", "/api/v1/support": "SupportRequest",
      "/api/v1/votes": "VoteRequest", "/api/v1/feedback/email": "PostEmailRequest",
    ]
    guard let schema = requests[call.path] else { return try error(404) }
    let problems = try Contract.problems(in: call.fields, as: schema)
    contractProblems += problems
    guard problems.isEmpty else { return try error(400) }
    if let file = call.file {
      if file.data.count > Self.screenshotLimit { return try error(413) }
      if !["image/png", "image/jpeg"].contains(file.type) { return try error(415) }
    }
    switch (call.method, call.path) {
    case ("POST", "/api/v1/feedback"): return try saved(as: "FeedbackResponse")
    case ("POST", "/api/v1/bugs"): return try saved(as: "BugResponse")
    case ("POST", "/api/v1/support"): return try checked(201, ["status": "sent", "mailed": supportMailed], as: "SupportResponse")
    case (_, "/api/v1/votes"): return try vote(call) ?? error(404)
    default:
      let post = call.fields["postId"] ?? ""
      emails[post] = call.method == "POST" ? call.fields["email"] : nil
      return try checked(200, ["id": post, "email": emails[post] != nil], as: "PostEmailResponse")
    }
  }

  private func matches(for text: String) throws -> (Int, [String: Any]) {
    let wanted = Self.words(in: text)
    let found = items.filter { !wanted.isDisjoint(with: Self.words(in: $0.title)) }.enumerated().map { index, item in
      ["id": item.id, "number": index + 1, "title": item.title, "kind": "feature", "votes": votes(on: item.id)] as [String: Any]
    }
    return try checked(200, ["matches": found], as: "MatchesResponse")
  }

  private func vote(_ call: SentCall) throws -> (Int, [String: Any])? {
    guard let id = call.fields["subjectId"], let install = call.fields["installId"], items.contains(where: { $0.id == id })
    else { return nil }
    let isVote = call.method == "POST"
    if isVote {
      voters[id, default: []].insert(install)
    } else {
      voters[id]?.remove(install)
    }
    return try checked(200, ["subjectId": id, "voted": isVote, "votes": votes(on: id)], as: "VoteResponse")
  }

  private func votes(on id: String) -> [String: Int] {
    ["web": items.first { $0.id == id }?.webVotes ?? 0, "app": voters[id]?.count ?? 0]
  }

  private func saved(as schema: String) throws -> (Int, [String: Any]) {
    postsMade += 1
    var body = ["id": "p\(postsMade)", "status": postStatus]
    if postStatus == "written" { body["link"] = Self.postLink }
    return try checked(201, body, as: schema)
  }

  private func checked(_ status: Int, _ body: [String: Any], as schema: String) throws -> (Int, [String: Any]) {
    contractProblems += try Contract.problems(in: body, as: schema)
    return (status, body)
  }

  private static func words(in text: String) -> Set<Substring> {
    Set(text.lowercased().split { !$0.isLetter }.filter { $0.count > 3 })
  }

  private static func read(_ request: URLRequest) -> SentCall {
    var call = SentCall(
      method: request.httpMethod ?? "", path: request.url?.path() ?? "",
      authorization: request.value(forHTTPHeaderField: "Authorization"))
    call.query = request.url?.query(percentEncoded: true).flatMap(decodedSearch)
    guard let body = request.httpBody else { return call }
    let type = request.value(forHTTPHeaderField: "Content-Type") ?? ""
    if type == "application/json" {
      call.fields = (try? JSONDecoder().decode([String: String].self, from: body)) ?? [:]
    } else if let boundary = type.split(separator: "boundary=").last {
      readForm(body, boundary: String(boundary), into: &call)
    }
    return call
  }

  private static func decodedSearch(_ query: String) -> String? {
    guard query.hasPrefix("q=") else { return nil }
    return query.dropFirst(2).replacingOccurrences(of: "+", with: " ").removingPercentEncoding
  }

  private static func readForm(_ body: Data, boundary: String, into call: inout SentCall) {
    let text = String(data: body, encoding: .isoLatin1) ?? ""
    for part in text.components(separatedBy: "--\(boundary)").dropFirst().dropLast() {
      let halves = part.components(separatedBy: "\r\n\r\n")
      let head = halves[0]
      let value = String(halves.dropFirst().joined(separator: "\r\n\r\n").unicodeScalars.dropLast(2))
      let data = value.data(using: .isoLatin1) ?? Data()
      guard let name = head.firstMatch(of: #/ name="([^"]+)"/#)?.1 else { continue }
      if let file = head.firstMatch(of: #/filename="([^"]+)"/#)?.1 {
        let type = head.components(separatedBy: "Content-Type: ").last ?? ""
        call.file = SentFile(name: String(file), type: type, data: data)
      } else {
        call.fields[String(name)] = String(decoding: data, as: UTF8.self)
      }
    }
  }
}

final class TestStorage {
  let defaults: UserDefaults
  private let suite = "gitback-kit-\(UUID().uuidString)"

  init() {
    defaults = UserDefaults(suiteName: suite)!
  }

  deinit {
    defaults.removePersistentDomain(forName: suite)
  }
}

extension FakeBoard {
  nonisolated func client(key: String = FakeBoard.key, defaults: UserDefaults) -> GitbackClient {
    GitbackClient(key: key, baseURL: Self.origin, defaults: defaults, appVersion: "1.2.3", transport: transport)
  }
}
