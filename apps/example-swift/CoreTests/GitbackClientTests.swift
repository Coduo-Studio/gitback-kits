import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
import Testing
@testable import GitbackKitCore

private let jpeg = Data([0xFF, 0xD8, 0xFF, 0x0D, 0x0A, 0x0D, 0x0A, 0x00])
private let png = Data([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])

struct GitbackClientTests {
  private let board = FakeBoard()
  private let storage = TestStorage()
  private var client: GitbackClient { board.client(defaults: storage.defaults) }
  private var signature: String { "Bearer \(FakeBoard.key)" }

  private func failure(_ call: () async throws(GitbackFailure) -> Void) async -> GitbackFailure? {
    do throws(GitbackFailure) {
      try await call()
      return nil
    } catch {
      return error
    }
  }

  private func post(_ client: GitbackClient) async -> GitbackFailure? {
    await failure { () throws(GitbackFailure) in
      _ = try await client.postFeedback(.feedback, title: "Hello", body: "", screenshot: nil)
    }
  }

  @Test func matchesAsksWithTheTextAndReadsThePosts() async throws {
    await board.add("m1", "Better C++ support", webVotes: 10)
    let found = try await client.matches(for: "C++ & better support?")
    #expect(found == [GitbackMatch(id: "m1", title: "Better C++ support", votes: GitbackVotes(web: 10, app: 0))])
    let call = SentCall(
      method: "GET", path: "/api/v1/feedback/matches", authorization: signature, query: "C++ & better support?")
    #expect(await board.calls == [call])
  }

  @Test func badgeLinkReadsTheBoardsLinkAndNoneWhenThePlanDropsIt() async throws {
    #expect(await client.badgeLink() == URL(string: "https://gitback.us/?ref=your-org/your-repo"))
    await board.answerBadge(nil)
    #expect(await client.badgeLink() == nil)
    await board.goOffline()
    #expect(await client.badgeLink() == nil)
    #expect(await board.calls.first == SentCall(method: "GET", path: "/api/v1/badge", authorization: signature))
  }

  @Test func matchesCutsALongTextWithoutSplittingAnEmoji() async throws {
    let fitting = String(repeating: "a", count: GitbackLimits.matchQuery - 1)
    _ = try await client.matches(for: fitting + "👍🏽 more")
    #expect(await board.calls.first?.query == fitting)
  }

  @Test func voteAndUnvoteNameThePostAndThisInstall() async throws {
    await board.add("m1", "Shared album", webVotes: 10)
    #expect(try await client.vote(on: "m1") == GitbackVotes(web: 10, app: 1))
    #expect(try await client.vote(on: "m1").total == 11, "a second Vote from one install counts once")
    #expect(try await client.unvote(on: "m1").total == 10)
    let calls = await board.calls
    #expect(calls.map(\.method) == ["POST", "POST", "DELETE"])
    for call in calls {
      #expect(call.path == "/api/v1/votes")
      #expect(call.authorization == signature)
      #expect(call.fields == ["subjectId": "m1", "installId": client.installId])
    }
    #expect(await board.contractProblems == [])
  }

  @Test(arguments: [GitbackFeedbackKind.feature, .feedback], [nil, jpeg, png])
  func feedbackCarriesItsKindTitleBodyAndScreenshot(kind: GitbackFeedbackKind, screenshot: Data?) async throws {
    let receipt = try await client.postFeedback(kind, title: "Álbum 👍", body: "For\n\ntrips", screenshot: screenshot)
    #expect(receipt == .posted(id: "p1", link: URL(string: FakeBoard.postLink)))
    let call = try #require(await board.calls.first)
    #expect(call.method == "POST")
    #expect(call.path == "/api/v1/feedback")
    #expect(call.authorization == signature)
    #expect(
      call.fields == ["kind": kind.rawValue, "title": "Álbum 👍", "body": "For\n\ntrips", "installId": client.installId])
    #expect(call.file == screenshot.map(expectedFile))
    #expect(await board.contractProblems == [])
  }

  @Test(arguments: [nil, jpeg, png])
  func aBugCarriesTheAppVersionTheSystemAndTheScreenshot(screenshot: Data?) async throws {
    _ = try await client.reportBug("Plays twice", screenshot: screenshot)
    let call = try #require(await board.calls.first)
    #expect(call.method == "POST")
    #expect(call.path == "/api/v1/bugs")
    #expect(call.authorization == signature)
    let fields = [
      "text": "Plays twice", "appVersion": "1.2.3", "os": GitbackClient.osVersion, "installId": client.installId,
    ]
    #expect(call.fields == fields)
    #expect(call.file == screenshot.map(expectedFile))
    #expect(await board.contractProblems == [])
  }

  @Test func supportCarriesTheMessageAndEmail() async throws {
    try await client.contactSupport(message: "It is missing", email: "sam@example.com")
    let fields = ["message": "It is missing", "email": "sam@example.com", "installId": client.installId]
    #expect(
      await board.calls
        == [SentCall(method: "POST", path: "/api/v1/support", authorization: signature, fields: fields)])
    #expect(await board.contractProblems == [])
  }

  @Test func anEmailIsAddedToAPostAndTakenOff() async throws {
    try await client.addEmail("sam@example.com", toPost: "p1")
    #expect(await board.emails == ["p1": "sam@example.com"])
    try await client.removeEmail(fromPost: "p1")
    #expect(await board.emails == [:])
    let calls = await board.calls
    #expect(calls.map(\.method) == ["POST", "DELETE"])
    #expect(calls.map(\.path) == ["/api/v1/feedback/email", "/api/v1/feedback/email"])
    #expect(calls.map(\.authorization) == [signature, signature])
    #expect(calls[0].fields == ["postId": "p1", "email": "sam@example.com", "installId": client.installId])
    #expect(calls[1].fields == ["postId": "p1", "installId": client.installId])
    #expect(await board.contractProblems == [])
  }

  @Test func aHeldPostHasNoLinkAndADroppedOneIsRefused() async throws {
    await board.answerPosts(as: "held")
    #expect(try await client.reportBug("Hello", screenshot: nil) == .held(id: "p1"))
    await board.answerPosts(as: "dropped")
    #expect(await post(client) == .refused)
  }

  @Test func aSavedPostWithNoUsableLinkIsStillPosted() async throws {
    for link in ["", #","link":"""#] {
      await board.answer(raw: #"{"id":"p1","status":"written"\#(link)}"#)
      #expect(try await client.reportBug("Hello", screenshot: nil) == .posted(id: "p1", link: nil))
    }
  }

  @Test(arguments: [
    (400, GitbackFailure.invalid), (401, .wrongKey), (403, .boardClosed), (404, .notFound),
    (413, .screenshotTooLarge), (415, .screenshotNotPNGOrJPEG), (429, .overLimit), (500, .server), (503, .server),
  ])
  func eachRefusalHasItsName(status: Int, expected: GitbackFailure) async {
    await board.fail(with: status)
    await expectEveryCall(of: client, toFailWith: expected)
  }

  @Test func aWrongKeyIsNamedByEveryCall() async {
    await expectEveryCall(of: board.client(key: "gb_pk_rotated", defaults: storage.defaults), toFailWith: .wrongKey)
  }

  @Test func noConnectionIsOfflineForEveryCall() async {
    await board.goOffline()
    await expectEveryCall(of: client, toFailWith: .offline)
  }

  @Test func everyCallGivesUpWhenTheServerIsSilentForTheSendTimeout() async {
    let sent = SentRequests()
    let silent = GitbackClient(key: FakeBoard.key, defaults: storage.defaults) { request in
      await sent.add(request)
      throw URLError(.timedOut)
    }
    await expectEveryCall(of: silent, toFailWith: .offline)
    let timeouts = await sent.requests.map(\.timeoutInterval)
    #expect(!timeouts.isEmpty)
    #expect(timeouts.allSatisfy { $0 == GitbackLimits.sendTimeout })
  }

  @Test func anAnswerThatCannotBeReadIsAServerFailure() async {
    await board.answer(raw: "<html>")
    #expect(await post(client) == .server)
  }

  @Test func theInstallIdIsMadeOnceAndSharedByEveryClient() {
    let made = client.installId
    #expect(!made.isEmpty)
    #expect(client.installId == made)
    #expect(storage.defaults.string(forKey: "gitback.installId") == made)
    #expect(board.client(defaults: TestStorage().defaults).installId != made)
  }

  @Test func aClientGoesToGitbackUnlessTheAppSaysOtherwise() {
    #expect(GitbackClient.gitbackURL.absoluteString == "https://gitback.us")
  }

  private func expectedFile(_ data: Data) -> SentFile {
    data == png
      ? SentFile(name: "screenshot.png", type: "image/png", data: data)
      : SentFile(name: "screenshot.jpg", type: "image/jpeg", data: data)
  }

  private func expectEveryCall(of client: GitbackClient, toFailWith expected: GitbackFailure) async {
    #expect(await post(client) == expected)
    #expect(await failure { () throws(GitbackFailure) in _ = try await client.matches(for: "Hello") } == expected)
    #expect(await failure { () throws(GitbackFailure) in _ = try await client.vote(on: "m1") } == expected)
    #expect(await failure { () throws(GitbackFailure) in _ = try await client.unvote(on: "m1") } == expected)
    #expect(
      await failure { () throws(GitbackFailure) in _ = try await client.reportBug("Hello", screenshot: nil) } == expected)
    #expect(
      await failure { () throws(GitbackFailure) in
        try await client.contactSupport(message: "Hello", email: "sam@example.com")
      } == expected)
    #expect(
      await failure { () throws(GitbackFailure) in try await client.addEmail("sam@example.com", toPost: "p1") } == expected)
    #expect(await failure { () throws(GitbackFailure) in try await client.removeEmail(fromPost: "p1") } == expected)
  }
}

private actor SentRequests {
  private(set) var requests: [URLRequest] = []

  func add(_ request: URLRequest) {
    requests.append(request)
  }
}
