import Foundation
import Testing
@testable import GitbackKitCore

@MainActor
private final class HeldPhoto {
  private var reply: CheckedContinuation<Data?, Never>?

  func load() async -> Data? {
    await withCheckedContinuation { reply = $0 }
  }

  func finish(_ data: Data?) async {
    while reply == nil { await Task.yield() }
    reply?.resume(returning: data)
    reply = nil
  }
}

@MainActor
private final class HeldLookup {
  private var release: CheckedContinuation<Void, Never>?

  func hold() async {
    await withCheckedContinuation { release = $0 }
  }

  func untilHeld() async {
    while release == nil { await Task.yield() }
  }

  func finish() {
    release?.resume()
    release = nil
  }
}

@MainActor
struct GitbackFormTests {
  private let board = FakeBoard()
  private let storage = TestStorage()
  private let photo = Data([0xFF, 0xD8, 0xFF])

  private func form(
    _ action: GitbackAction, actions: [GitbackAction] = GitbackAction.allCases, key: String = FakeBoard.key,
    screenshot: Data? = nil
  ) -> GitbackForm {
    GitbackForm(
      client: board.client(key: key, defaults: storage.defaults), actions: actions, opensOn: action,
      screenshot: screenshot, defaults: storage.defaults)
  }

  private func requestWithMatches() async throws -> (GitbackForm, GitbackMatch) {
    await board.add("m1", "Shared album", webVotes: 14)
    let form = form(.request)
    form.title = "Shared album"
    await form.matchLookup?.value
    return (form, try #require(shown(form).first))
  }

  private func shown(_ form: GitbackForm) -> [GitbackMatch] {
    guard case .loaded(let list) = form.matches else { return [] }
    return list
  }

  private func post(_ form: GitbackForm) throws -> GitbackPost {
    guard case .post(let post) = form.result else { throw NoPost() }
    return post
  }

  private struct NoPost: Error {}

  private func text(_ count: Int) -> String { String(repeating: "a", count: count) }

  @Test("SWIFT-01 I send feedback, a bug or a request with a title, details and a screenshot")
  func sendsAPost() async throws {
    for action in [GitbackAction.feedback, .bug, .request] {
      let form = form(action, screenshot: photo)
      #expect(!form.canSend)
      form.details = " Only with flash \n"
      #expect(!form.canSend, "details alone cannot be sent")
      form.title = " Plays twice "
      await form.send()
      #expect(try post(form).title == "Plays twice")
      #expect(try post(form).link?.absoluteString == FakeBoard.postLink)
      #expect(form.title.isEmpty && form.details.isEmpty && form.screenshot == nil)
    }
    let calls = await board.calls
    #expect(calls.map(\.path) == ["/api/v1/feedback", "/api/v1/bugs", "/api/v1/feedback"])
    #expect(calls.map { $0.fields["kind"] } == ["feedback", nil, "feature"])
    #expect(calls.map { $0.fields["title"] } == ["Plays twice", nil, "Plays twice"])
    #expect(calls.map { $0.fields["body"] } == ["Only with flash", nil, "Only with flash"])
    #expect(calls[1].fields["text"] == "Plays twice\n\nOnly with flash")
    #expect(calls.map(\.file?.data) == [photo, photo, photo])
    #expect(await board.contractProblems == [])
  }

  @Test("SWIFT-01 the fields stop at their limits, and what fits is sent whole")
  func limits() async {
    let feedback = form(.feedback)
    feedback.title = text(201)
    feedback.details = text(5001)
    #expect(feedback.title.count == 200)
    #expect(feedback.details.count == 5000)
    await feedback.send()

    let bug = form(.bug)
    bug.title = text(100)
    bug.details = text(5001)
    #expect(bug.details.count == 4898)
    bug.title += "a"
    #expect(bug.title.count == 100)
    await bug.send()

    let support = form(.support)
    support.title = text(10_001)
    support.supportEmail = text(300)
    #expect(support.title.count == 10_000)
    #expect(support.supportEmail.count == 254)
    support.supportEmail = "sam@example.com"
    await support.send()

    let calls = await board.calls
    #expect(calls.count == 3)
    #expect(calls[1].fields["text"]?.count == 5000)
    #expect(await board.contractProblems == [])
  }

  @Test("SWIFT-01 a long bug switched to Feedback keeps every word and moves into the body")
  func longTextCarriedOver() async {
    let form = form(.bug)
    form.title = text(300)
    form.details = "More"
    form.action = .feedback
    #expect(form.title.count == 300)
    form.title += "b"
    #expect(form.title == text(300), "a field over its limit can only get shorter")
    await form.send()
    let fields = await board.calls.first?.fields
    #expect(fields?["title"] == text(200))
    #expect(fields?["body"] == text(300) + "\n\nMore")
    #expect(await board.contractProblems == [])
  }

  @Test("SWIFT-01 line breaks stay in the text and leave the title that is sent and shown")
  func lineBreaks() async throws {
    let short = form(.request)
    short.title = "Shared \r\n\n album"
    await short.send()
    #expect(try post(short).title == "Shared album")

    let bug = form(.bug)
    bug.title = "Steps:\n1. Open"
    await bug.send()
    #expect(try post(bug).title == "Steps: 1. Open")

    let long = form(.bug)
    long.title = "Steps:\n" + text(300)
    long.action = .feedback
    await long.send()
    #expect(try post(long).title == "Steps: " + text(300))

    let calls = await board.calls
    #expect(calls.map { $0.fields["title"] } == ["Shared album", nil, "Steps: " + text(193)])
    #expect(calls[1].fields["text"] == "Steps:\n1. Open")
    #expect(calls[2].fields["body"] == "Steps:\n" + text(300))
  }

  @Test("SWIFT-01 a text too long for the chosen action cannot be sent until I shorten it")
  func tooLongForTheAction() {
    let form = form(.support)
    form.title = text(6000)
    form.action = .bug
    #expect(!form.canSend)
    #expect(form.title.count == 6000)
    form.title = text(5000)
    #expect(form.canSend)
  }

  @Test("SWIFT-01 Send waits for the screenshot, and a removed one is not sent")
  func screenshotLoading() async {
    let form = form(.bug)
    form.title = "Plays twice"
    let held = HeldPhoto()
    form.loadScreenshot(from: held.load)
    let load = form.screenshotLoad
    #expect(form.showsScreenshot && !form.canSend)
    await held.finish(photo)
    await load?.value
    #expect(form.screenshot == photo && form.canSend)

    let second = HeldPhoto()
    form.loadScreenshot(from: second.load)
    let secondLoad = form.screenshotLoad
    form.removeScreenshot()
    #expect(form.canSend)
    await second.finish(Data("late".utf8))
    await secondLoad?.value
    #expect(form.screenshot == photo, "a cancelled load was attached")

    form.removeScreenshot()
    #expect(!form.showsScreenshot)
    await form.send()
    #expect(await board.calls.map(\.file) == [nil])
  }

  @Test("SWIFT-01 a screenshot that fails to load shows the offline line, keeps the earlier one and does not block Send")
  func screenshotFails() async {
    let form = form(.bug)
    form.title = "Plays twice"
    form.loadScreenshot { nil }
    await form.screenshotLoad?.value
    #expect(form.errorLine == "Couldn't send. Try again.")
    #expect(form.canSend && !form.showsScreenshot)

    form.loadScreenshot { self.photo }
    await form.screenshotLoad?.value
    #expect(form.errorLine == nil && form.screenshot == photo)
    form.loadScreenshot { nil }
    await form.screenshotLoad?.value
    #expect(form.errorLine != nil && form.screenshot == photo)

    form.loadScreenshot { nil }
    let load = form.screenshotLoad
    form.action = .support
    await load?.value
    #expect(form.errorLine == nil, "Support takes no screenshot")
  }

  @Test("SWIFT-02 matches show while I type a request, after one call for the last text")
  func matchesWhileTyping() async {
    for (id, title) in [("m1", "Shared album"), ("m2", "Album covers"), ("m3", "Print an album"), ("m4", "Album order")] {
      await board.add(id, title)
    }
    let form = form(.request)
    for typed in ["Al", "Alb", " Album "] {
      form.title = typed
      #expect(form.matches == .loading)
    }
    let started = ContinuousClock.now
    await form.matchLookup?.value
    #expect(ContinuousClock.now - started >= .milliseconds(250))
    #expect(shown(form).map(\.id) == ["m1", "m2", "m3"], "at most three rows")
    #expect(await board.calls.map(\.query) == ["Album"])

    form.title = "Album c"
    #expect(shown(form).count == 3, "the rows stay while the next lookup runs")
    form.title = ""
    #expect(form.matches == .none)
  }

  @Test("SWIFT-02 only a request looks for matches, and a failed lookup shows none")
  func matchesOnlyForRequests() async {
    await board.add("m1", "Shared album")
    let form = form(.feedback)
    form.title = "Shared album"
    #expect(form.matchLookup == nil && form.matches == .none)
    form.action = .request
    await form.matchLookup?.value
    #expect(shown(form).map(\.id) == ["m1"])
    form.action = .bug
    #expect(form.matches == .none)

    await board.fail(with: 403)
    form.action = .request
    await form.matchLookup?.value
    #expect(form.matches == .none)
    #expect(form.errorLine == nil)
    #expect(form.canSend)
  }

  @Test("SWIFT-02 a Vote counts at once, is remembered, and can be taken back")
  func voteAndTakeBack() async throws {
    let (form, match) = try await requestWithMatches()
    #expect(form.closeLabel == "Cancel")
    await board.holdAnswers()
    let voting = Task { await form.toggleVote(on: match) }
    await board.untilACallIsHeld()
    #expect(form.voted == ["m1"])
    #expect(shown(form).first?.votes.total == 15)
    await form.toggleVote(on: match)
    await board.releaseAnswers()
    await voting.value
    #expect(await board.calls.filter { $0.path == "/api/v1/votes" }.count == 1, "a second tap waits for the first")
    #expect(form.closeLabel == "Done")

    let reopened = self.form(.request)
    #expect(reopened.voted == ["m1"])
    #expect(reopened.closeLabel == "Cancel")
    await form.toggleVote(on: try #require(shown(form).first))
    #expect(form.voted.isEmpty)
    #expect(shown(form).first?.votes.total == 14)
    #expect(form.closeLabel == "Cancel")
    #expect(self.form(.request).voted.isEmpty)
  }

  @Test("SWIFT-02 a Vote returns to its old state when the call fails")
  func failedVote() async throws {
    let (form, match) = try await requestWithMatches()
    await board.goOffline()
    await form.toggleVote(on: match)
    #expect(form.voted.isEmpty)
    #expect(shown(form) == [match])
    #expect(self.form(.request).voted.isEmpty)

    await board.goOffline(false)
    await form.toggleVote(on: match)
    let votedMatch = try #require(shown(form).first)
    await board.fail(with: 429)
    await form.toggleVote(on: votedMatch)
    #expect(form.voted == ["m1"])
    #expect(shown(form) == [votedMatch])
    #expect(self.form(.request).voted == ["m1"])
  }

  @Test("SWIFT-02 a Vote stays counted when an older lookup answers after it")
  func lateLookupKeepsTheVote() async throws {
    let board = board
    let lookup = HeldLookup()
    await board.add("m1", "Shared album", webVotes: 14)
    let client = GitbackClient(
      key: FakeBoard.key, baseURL: FakeBoard.origin, defaults: storage.defaults, appVersion: "1",
      transport: { request in
        let answer = try await board.transport(request)
        if request.url?.query()?.contains("albums") == true { await lookup.hold() }
        return answer
      })
    let form = GitbackForm(client: client, opensOn: .request, defaults: storage.defaults)
    form.title = "Shared album"
    await form.matchLookup?.value
    form.title = "Shared albums"
    await lookup.untilHeld()
    await form.toggleVote(on: try #require(shown(form).first))
    #expect(shown(form).first?.votes.total == 15)
    lookup.finish()
    await form.matchLookup?.value
    #expect(shown(form).first?.votes.total == 15)
  }

  @Test("SWIFT-03 Support needs a message and a valid email, and says where the reply goes")
  func support() async {
    let form = form(.support)
    form.title = "It is missing"
    #expect(!form.canSend)
    form.supportEmail = "sam@example"
    #expect(!form.canSend)
    form.supportEmail = "sam@example.com "
    #expect(form.canSend)
    await form.send()
    #expect(form.result == .supportSent(email: "sam@example.com", mailed: true))
    #expect(await board.calls.map { $0.fields["message"] } == ["It is missing"])
    #expect(await board.contractProblems == [])
    form.title = "One more thing"
    #expect(form.result == nil)
  }

  @Test("SWIFT-03 when the confirmation mail did not go out, Support still shows Message sent and says so")
  func supportNotMailed() async {
    await board.answerSupport(mailed: false)
    let form = form(.support)
    form.title = "It is missing"
    form.supportEmail = "sam@example.com"
    await form.send()
    #expect(form.result == .supportSent(email: "sam@example.com", mailed: false))
    #expect(
      GitbackWords.supportSentLine("sam@example.com", mailed: false)
        == "We'll reply to sam@example.com. We couldn't email you a confirmation.")
    #expect(await board.contractProblems == [])
  }

  @Test("SWIFT-03 details and a screenshot from another action stay out of a Support message and wait for the next bug")
  func supportSendsNoDetails() async {
    let form = form(.bug, screenshot: photo)
    form.title = "It is missing"
    form.details = "Only with flash"
    form.supportEmail = "sam@example.com"
    let held = HeldPhoto()
    form.loadScreenshot(from: held.load)
    let load = form.screenshotLoad
    form.action = .support
    #expect(form.canSend && !form.showsScreenshot)
    form.action = .bug
    #expect(form.details == "Only with flash" && form.showsScreenshot)
    form.action = .support
    await form.send()
    #expect(await board.calls.map(\.fields.count) == [3])
    #expect(await board.calls.map(\.file) == [nil])
    await held.finish(photo)
    await load?.value
    form.title = " "
    #expect(form.result == .supportSent(email: "sam@example.com", mailed: true), "the card stays until something is typed")
    form.action = .bug
    #expect(form.result == nil && form.title == " ")
    #expect(form.details == "Only with flash" && form.screenshot == photo)
    form.title = "Plays twice"
    await form.send()
    #expect(form.details.isEmpty && form.screenshot == nil)
  }

  @Test("SWIFT-04 a held post says so and has no link")
  func held() async throws {
    await board.answerPosts(as: "held")
    let form = form(.request)
    form.title = "Shared album"
    await form.send()
    #expect(try post(form) == GitbackPost(id: "p1", title: "Shared album", link: nil, isHeld: true))
  }

  @Test("SWIFT-04 a failed send keeps everything I wrote, and Send works again")
  func failedSendKeepsTheText() async throws {
    let cases: [(status: Int, failure: GitbackFailure, line: String)] = [
      (400, .invalid, "Couldn't send. Try again."),
      (429, .overLimit, "Couldn't post this right now. Try again later."),
      (401, .wrongKey, "Couldn't send. Try again."),
      (503, .server, "Couldn't send. Try again."),
    ]
    for action in GitbackAction.allCases {
      let form = form(action, screenshot: photo)
      form.title = "Shared album"
      form.details = "For trips"
      form.supportEmail = "sam@example.com"
      func expectKept(_ failure: GitbackFailure, _ line: String) {
        #expect(form.failure == failure)
        #expect(form.errorLine == line)
        #expect(form.title == "Shared album" && form.details == "For trips")
        #expect(form.supportEmail == "sam@example.com" && form.screenshot == photo)
        #expect(form.result == nil && form.canSend)
      }
      for (status, failure, line) in cases {
        await board.fail(with: status)
        await form.send()
        expectKept(failure, line)
      }
      await board.fail(with: nil)
      await board.goOffline()
      await form.send()
      expectKept(.offline, "Couldn't send. Try again.")
      await board.goOffline(false)
      if action != .support {
        await board.answerPosts(as: "dropped")
        await form.send()
        expectKept(.refused, "Couldn't post this. Try rewording it.")
        await board.answerPosts(as: "written")
      }
      await form.send()
      #expect(form.errorLine == nil && form.result != nil)
    }
  }

  @Test("SWIFT-04 the matches stay after a failed send, and editing removes the error line")
  func errorLineGoes() async throws {
    let (form, match) = try await requestWithMatches()
    await board.goOffline()
    let edits: [(GitbackForm) -> Void] = [
      { $0.title += "s" }, { $0.details += "s" }, { $0.supportEmail += "s" }, { $0.removeScreenshot() },
    ]
    for edit in edits {
      await form.send()
      #expect(form.errorLine != nil)
      #expect(shown(form) == [match])
      edit(form)
      #expect(form.errorLine == nil)
    }
  }

  @Test("SWIFT-04 nothing changes while a post is being sent, and it is sent once")
  func editsWhileSending() async {
    let form = form(.bug, screenshot: photo)
    form.title = "Plays twice"
    await board.holdAnswers()
    let sending = Task { await form.send() }
    await board.untilACallIsHeld()
    #expect(form.isSending && !form.canSend)
    form.title = "Something else"
    form.details = "More"
    form.action = .support
    form.removeScreenshot()
    #expect(form.title == "Plays twice" && form.details.isEmpty && form.action == .bug && form.screenshot == photo)
    await form.send()
    await board.goOffline()
    await board.releaseAnswers()
    await sending.value
    #expect(!form.isSending && form.canSend)
    #expect(await board.calls.count == 1)
  }

  @Test("SWIFT-04 a Vote pressed while a request is being sent does nothing")
  func voteWhileSending() async throws {
    let (form, match) = try await requestWithMatches()
    await board.holdAnswers()
    let sending = Task { await form.send() }
    await board.untilACallIsHeld()
    let voting = Task { await form.toggleVote(on: match) }
    for _ in 0..<100 { await Task.yield() }
    #expect(form.voted.isEmpty && shown(form) == [match])
    await board.releaseAnswers()
    await sending.value
    await voting.value
    #expect(await board.calls.map(\.path) == ["/api/v1/feedback/matches", "/api/v1/feedback"])
  }

  @Test("SWIFT-05 I leave an email for replies on a sent post and stop the emails")
  func replyEmail() async throws {
    let form = form(.feedback)
    form.title = "Shared album"
    await form.send()
    form.replyEmail = "sam@example"
    #expect(!form.canSaveReplyEmail)
    form.replyEmail = " sam@example.com"
    await form.saveReplyEmail()
    #expect(try post(form).savedEmail == "sam@example.com")
    #expect(await board.emails == ["p1": "sam@example.com"])
    await form.stopEmails()
    #expect(try post(form).savedEmail == nil)
    #expect(await board.emails == [:])
    #expect(form.replyEmail.isEmpty)
    #expect(await board.contractProblems == [])
  }

  @Test("SWIFT-05 an email that fails to save shows the offline line and keeps what I typed")
  func replyEmailFails() async throws {
    let form = form(.feedback)
    form.title = "Shared album"
    await form.send()
    form.replyEmail = "sam@example.com"
    await board.fail(with: 400)
    await form.saveReplyEmail()
    #expect(form.errorLine == "Couldn't send. Try again.")
    #expect(form.replyEmail == "sam@example.com" && form.canSaveReplyEmail)
    #expect(try post(form).savedEmail == nil)
    await board.fail(with: nil)
    await form.saveReplyEmail()
    await board.goOffline()
    await form.stopEmails()
    #expect(form.errorLine == "Couldn't send. Try again.")
    #expect(try post(form).savedEmail == "sam@example.com")
  }

  @Test("SWIFT-05 an email answered after I start the next post changes nothing on it")
  func lateEmailAnswer() async {
    for isOffline in [false, true] {
      let form = form(.feedback)
      form.title = "Shared album"
      await form.send()
      form.replyEmail = "sam@example.com"
      await board.holdAnswers()
      let saving = Task { await form.saveReplyEmail() }
      await board.untilACallIsHeld()
      #expect(!form.canSaveReplyEmail)
      form.title = "Darker icons"
      await board.goOffline(isOffline)
      await board.releaseAnswers()
      await saving.value
      #expect(form.result == nil && form.errorLine == nil)
    }
  }

  @Test("SWIFT-06 the app chooses which actions show and which one opens")
  func chosenActions() {
    let form = form(.support, actions: [.request, .feedback])
    #expect(form.actions == [.request, .feedback])
    #expect(form.action == .request, "an action the app left out cannot open")
    form.action = .support
    #expect(form.action == .request)
    form.action = .feedback
    #expect(form.action == .feedback)
    #expect(self.form(.bug).actions == [.bug, .feedback, .request, .support])
  }
}
