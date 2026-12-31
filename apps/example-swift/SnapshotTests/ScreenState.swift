import SwiftUI
import UIKit
@testable import GitbackKitExample

enum ScreenState: String, CaseIterable, Sendable {
  case feedbackEmpty = "feedback-empty"
  case feedbackFilled = "feedback-filled"
  case bugEmpty = "bug-empty"
  case bugFilled = "bug-filled"
  case requestLoading = "request-loading"
  case requestMatches = "request-matches"
  case requestVoted = "request-voted"
  case supportEmpty = "support-empty"
  case supportFilled = "support-filled"
  case sending
  case posted
  case postedTypingEmail = "posted-typing-email"
  case emailSaved = "email-saved"
  case held
  case refused
  case overLimit = "over-limit"
  case offline
  case supportSent = "support-sent"
  case supportNotMailed = "support-not-mailed"

  var isKeyboardUp: Bool {
    switch self {
    case .feedbackEmpty, .feedbackFilled, .bugEmpty, .bugFilled, .requestLoading, .requestMatches, .requestVoted,
      .supportEmpty, .supportFilled, .postedTypingEmail:
      true
    case .sending, .posted, .emailSaved, .held, .refused, .overLimit, .offline, .supportSent, .supportNotMailed: false
    }
  }

  private var action: GitbackAction {
    switch self {
    case .feedbackEmpty, .feedbackFilled, .refused: .feedback
    case .bugEmpty, .bugFilled, .sending, .offline, .posted, .postedTypingEmail, .emailSaved, .held: .bug
    case .requestLoading, .requestMatches, .requestVoted, .overLimit: .request
    case .supportEmpty, .supportFilled, .supportSent, .supportNotMailed: .support
    }
  }

  private var answers: DrawnBoard {
    switch self {
    case .requestLoading, .sending: .silent
    case .held: .holding
    case .refused: .refusing
    case .overLimit: .overLimit
    case .offline: .offline
    case .supportNotMailed: .notMailing
    default: .posting
    }
  }

  @MainActor
  func form(actions: [GitbackAction]?) async throws -> GitbackForm {
    let defaults = UserDefaults(suiteName: UUID().uuidString)!
    let client = GitbackClient(key: "gb_pk_test", defaults: defaults, transport: answers.transport)
    let form = GitbackForm(
      client: client, actions: actions ?? [action], opensOn: action, screenshot: action == .bug ? Self.screenshot : nil,
      defaults: defaults)
    switch self {
    case .feedbackEmpty, .bugEmpty, .supportEmpty: break
    case .feedbackFilled: fillFeedback(form)
    case .bugFilled: fillBug(form)
    case .requestLoading: form.title = "Export my list as a file"
    case .requestMatches: try await findMatches(form)
    case .requestVoted:
      try await findMatches(form)
      await voteOnFirst(form)
    case .supportFilled: fillSupport(form)
    case .sending:
      fillBug(form)
      Task { await form.send() }
      while !form.isSending { await Task.yield() }
    case .posted, .held, .offline:
      fillBug(form)
      await form.send()
    case .postedTypingEmail:
      fillBug(form)
      await form.send()
      form.replyEmail = "maya@example.com"
    case .emailSaved:
      fillBug(form)
      await form.send()
      form.replyEmail = "maya@example.com"
      await form.saveReplyEmail()
    case .refused:
      fillFeedback(form)
      await form.send()
    case .overLimit:
      try await findMatches(form)
      await form.send()
    case .supportSent, .supportNotMailed:
      fillSupport(form)
      await form.send()
    }
    return form
  }

  @MainActor
  private func fillFeedback(_ form: GitbackForm) {
    form.title = "The new home screen is great"
    form.details = "I find my lists much faster now. The colours are calmer too."
  }

  @MainActor
  private func fillBug(_ form: GitbackForm) {
    form.title = "The app closes when I open a shared list"
    form.details = "It happens every time, on the train and at home."
  }

  @MainActor
  private func fillSupport(_ form: GitbackForm) {
    form.title = "I paid for the year but the app still says free."
    form.supportEmail = "maya@example.com"
  }

  @MainActor
  private func findMatches(_ form: GitbackForm) async throws {
    form.title = "Export my list as a file"
    form.details = "So I can print it or send it by email."
    await form.matchLookup?.value
  }

  @MainActor
  private func voteOnFirst(_ form: GitbackForm) async {
    guard case .loaded(let list) = form.matches, let first = list.first else { return }
    await form.toggleVote(on: first)
  }

  @MainActor
  static var screenshot: Data {
    UIGraphicsImageRenderer(size: CGSize(width: 201, height: 437)).jpegData(withCompressionQuality: 0.8) { page in
      UIColor.systemGray6.setFill()
      page.fill(CGRect(x: 0, y: 0, width: 201, height: 437))
      UIColor.black.setFill()
      page.fill(CGRect(x: 16, y: 50, width: 90, height: 20))
      UIColor.white.setFill()
      for row in 0..<8 { page.fill(CGRect(x: 16, y: 90 + row * 36, width: 169, height: 30)) }
    }
  }
}

struct DrawnBoard: Sendable {
  static let posting = DrawnBoard()
  static let holding = DrawnBoard(postStatus: "held")
  static let refusing = DrawnBoard(postStatus: "dropped")
  static let overLimit = DrawnBoard(postCode: 429)
  static let offline = DrawnBoard(isOffline: true)
  static let silent = DrawnBoard(isSilent: true)
  static let notMailing = DrawnBoard(supportMailed: false)

  var postStatus = "written"
  var postCode = 201
  var isOffline = false
  var isSilent = false
  var supportMailed = true

  var transport: GitbackTransport {
    { request in
      if isSilent { try await Task.sleep(for: .seconds(3600)) }
      if isOffline { throw URLError(.notConnectedToInternet) }
      let path = request.url!.lastPathComponent
      let code = path == "bugs" || path == "feedback" ? postCode : 200
      let response = HTTPURLResponse(url: request.url!, statusCode: code, httpVersion: nil, headerFields: nil)!
      return (Data(answer(to: path).utf8), response)
    }
  }

  private func answer(to path: String) -> String {
    switch path {
    case "matches":
      """
      {"matches": [
        {"id": "m1", "title": "Export to a spreadsheet", "votes": {"web": 4, "app": 2}},
        {"id": "m2", "title": "Print a list", "votes": {"web": 10, "app": 4}},
        {"id": "m3", "title": "Share a list as a PDF with people who do not have the app", "votes": {"web": 2, "app": 1}}
      ]}
      """
    case "votes": #"{"votes": {"web": 4, "app": 3}}"#
    case "badge": #"{"href": "https://gitback.us/?ref=your-org/your-repo"}"#
    case "support": #"{"status": "sent", "mailed": \#(supportMailed)}"#
    default: #"{"id": "p1", "status": "\#(postStatus)", "link": "https://gitback.us/b/your-org/your-repo/12"}"#
    }
  }
}
