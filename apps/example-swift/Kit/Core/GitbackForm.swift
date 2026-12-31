import Foundation
import Observation

enum GitbackMatches: Equatable {
  case none
  case loading
  case loaded([GitbackMatch])
}

struct GitbackPost: Equatable {
  let id: String
  let title: String
  let link: URL?
  let isHeld: Bool
  var savedEmail: String?
}

enum GitbackResult: Equatable {
  case post(GitbackPost)
  case supportSent(email: String, mailed: Bool)
}

@MainActor
@Observable
final class GitbackForm {
  static let matchDelay: Duration = .milliseconds(300)

  let actions: [GitbackAction]
  private(set) var matches: GitbackMatches = .none
  private(set) var voted: Set<String>
  private(set) var screenshot: Data?
  private(set) var isSending = false
  private(set) var isChangingReplyEmail = false
  private(set) var result: GitbackResult?
  private(set) var failure: GitbackFailure?
  private(set) var screenshotLoad: Task<Void, Never>?
  private(set) var badgeLink: URL?
  @ObservationIgnored private(set) var matchLookup: Task<Void, Never>?

  private var shownAction: GitbackAction
  private var draft = GitbackDraft()
  private var typedSupportEmail = ""
  private var typedReplyEmail = ""
  @ObservationIgnored private var hasAnsweredLookup = false
  @ObservationIgnored private var pendingVotes: Set<String> = []
  @ObservationIgnored private var votedSinceLookup: Set<String> = []
  @ObservationIgnored private let client: GitbackClient
  @ObservationIgnored private let defaults: UserDefaults
  private let votedBeforeOpening: Set<String>

  init(
    client: GitbackClient,
    actions: [GitbackAction] = GitbackAction.allCases,
    opensOn first: GitbackAction? = nil,
    screenshot: Data? = nil,
    defaults: UserDefaults = .standard
  ) {
    precondition(!actions.isEmpty, "Give GitbackForm at least one action to show")
    self.client = client
    self.actions = actions
    self.screenshot = screenshot
    self.defaults = defaults
    shownAction = first.flatMap { actions.contains($0) ? $0 : nil } ?? actions[0]
    votedBeforeOpening = GitbackInstall.votedIds(in: defaults)
    voted = votedBeforeOpening
  }

  var action: GitbackAction {
    get { shownAction }
    set {
      guard newValue != shownAction, actions.contains(newValue), !isSending else { return }
      shownAction = newValue
      failure = nil
      result = nil
      lookUpMatches()
    }
  }

  var title: String {
    get { draft.title }
    set {
      let typed = accepted(newValue, over: draft.title, limit: draft.titleLimit(for: action))
      guard typed != draft.title else { return }
      draft.title = typed
      draftChanged(to: typed)
      lookUpMatches()
    }
  }

  var details: String {
    get { draft.details }
    set {
      let typed = accepted(newValue, over: draft.details, limit: draft.detailsLimit(for: action))
      guard typed != draft.details else { return }
      draft.details = typed
      draftChanged(to: typed)
    }
  }

  var supportEmail: String {
    get { typedSupportEmail }
    set {
      let typed = accepted(newValue, over: typedSupportEmail, limit: GitbackLimits.email)
      guard typed != typedSupportEmail else { return }
      typedSupportEmail = typed
      failure = nil
    }
  }

  var replyEmail: String {
    get { typedReplyEmail }
    set {
      guard !isChangingReplyEmail else { return }
      let typed = accepted(newValue, over: typedReplyEmail, limit: GitbackLimits.email)
      guard typed != typedReplyEmail else { return }
      typedReplyEmail = typed
      failure = nil
    }
  }

  var canSend: Bool {
    guard !isSending, !draft.trimmedTitle.isEmpty, draft.fits(action) else { return false }
    if action.takesScreenshot, screenshotLoad != nil { return false }
    return !action.takesEmail || GitbackLimits.isEmail(Self.trimmed(supportEmail))
  }

  var canSaveReplyEmail: Bool {
    !isChangingReplyEmail && GitbackLimits.isEmail(Self.trimmed(replyEmail))
  }

  var showsScreenshot: Bool {
    action.takesScreenshot && (screenshot != nil || screenshotLoad != nil)
  }

  var closeLabel: String {
    voted.isSubset(of: votedBeforeOpening) ? GitbackWords.cancel : GitbackWords.done
  }

  var errorLine: String? {
    guard let failure else { return nil }
    return result == nil ? GitbackWords.line(for: failure) : GitbackWords.offline
  }

  func loadScreenshot(from load: @escaping @MainActor () async -> Data?) {
    guard !isSending else { return }
    failure = nil
    screenshotLoad?.cancel()
    screenshotLoad = Task {
      let loaded = await load()
      guard !Task.isCancelled else { return }
      screenshot = loaded ?? screenshot
      screenshotLoad = nil
      if loaded == nil, action.takesScreenshot { failure = .offline }
    }
  }

  func loadBadgeLink() async {
    badgeLink = await client.badgeLink()
  }

  func removeScreenshot() {
    guard !isSending else { return }
    failure = nil
    if screenshotLoad == nil {
      screenshot = nil
    } else {
      cancelScreenshotLoad()
    }
  }

  func toggleVote(on match: GitbackMatch) async {
    guard !isSending, pendingVotes.insert(match.id).inserted else { return }
    defer { pendingVotes.remove(match.id) }
    votedSinceLookup.insert(match.id)
    let wasVoted = voted.contains(match.id)
    var expected = match.votes
    expected.app = max(0, expected.app + (wasVoted ? -1 : 1))
    show(expected, on: match.id, isVoted: !wasVoted)
    do {
      let counted = try await wasVoted ? client.unvote(on: match.id) : client.vote(on: match.id)
      GitbackInstall.remember(isVoted: !wasVoted, on: match.id, in: defaults)
      show(counted, on: match.id, isVoted: !wasVoted)
    } catch {
      show(match.votes, on: match.id, isVoted: wasVoted)
    }
  }

  func send() async {
    guard canSend else { return }
    matchLookup?.cancel()
    if matches == .loading { matches = .none }
    failure = nil
    result = nil
    isSending = true
    defer { isSending = false }
    do throws(GitbackFailure) {
      let sent = try await deliver()
      clearWhatWasSent()
      result = sent
    } catch {
      failure = error
    }
  }

  func saveReplyEmail() async {
    guard canSaveReplyEmail else { return }
    let email = Self.trimmed(replyEmail)
    await changeReplyEmail(to: email) { [client] postId throws(GitbackFailure) in
      try await client.addEmail(email, toPost: postId)
    }
  }

  func stopEmails() async {
    await changeReplyEmail(to: nil) { [client] postId throws(GitbackFailure) in
      try await client.removeEmail(fromPost: postId)
    }
  }

  private func changeReplyEmail(
    to email: String?, call: (String) async throws(GitbackFailure) -> Void
  ) async {
    guard case .post(var post) = result, !isChangingReplyEmail else { return }
    failure = nil
    isChangingReplyEmail = true
    defer { isChangingReplyEmail = false }
    do throws(GitbackFailure) {
      try await call(post.id)
      guard isShowing(post) else { return }
      post.savedEmail = email
      result = .post(post)
      if email == nil { typedReplyEmail = "" }
    } catch {
      guard isShowing(post) else { return }
      failure = error
    }
  }

  private func deliver() async throws(GitbackFailure) -> GitbackResult {
    let receipt: GitbackReceipt
    switch action {
    case .support:
      let email = Self.trimmed(supportEmail)
      let mailed = try await client.contactSupport(message: draft.trimmedTitle, email: email)
      return .supportSent(email: email, mailed: mailed)
    case .bug:
      receipt = try await client.reportBug(draft.whole, screenshot: screenshot)
    case .feedback, .request:
      receipt = try await client.postFeedback(
        action == .request ? .feature : .feedback,
        title: draft.postTitle, body: draft.postBody, screenshot: screenshot)
    }
    return switch receipt {
    case .posted(let id, let link):
      .post(GitbackPost(id: id, title: draft.titleOnOneLine, link: link, isHeld: false))
    case .held(let id):
      .post(GitbackPost(id: id, title: draft.titleOnOneLine, link: nil, isHeld: true))
    }
  }

  private func lookUpMatches() {
    matchLookup?.cancel()
    let text = draft.trimmedTitle
    guard action.showsMatches, !text.isEmpty else {
      matches = .none
      hasAnsweredLookup = false
      return
    }
    if !hasAnsweredLookup { matches = .loading }
    matchLookup = Task {
      try? await Task.sleep(for: Self.matchDelay)
      guard !Task.isCancelled else { return }
      votedSinceLookup = pendingVotes
      let found = (try? await client.matches(for: text)) ?? []
      guard !Task.isCancelled else { return }
      hasAnsweredLookup = true
      matches = found.isEmpty ? .none : .loaded(withShownVotes(Array(found.prefix(GitbackLimits.shownMatches))))
    }
  }

  private func withShownVotes(_ found: [GitbackMatch]) -> [GitbackMatch] {
    guard case .loaded(let shown) = matches else { return found }
    return found.map { match in
      guard votedSinceLookup.contains(match.id) else { return match }
      return shown.first { $0.id == match.id } ?? match
    }
  }

  private func draftChanged(to typed: String) {
    failure = nil
    if !Self.trimmed(typed).isEmpty { result = nil }
  }

  private func clearWhatWasSent() {
    typedReplyEmail = ""
    matches = .none
    hasAnsweredLookup = false
    guard action != .support else {
      draft.title = ""
      return
    }
    draft = GitbackDraft()
    screenshot = nil
    cancelScreenshotLoad()
  }

  private func cancelScreenshotLoad() {
    screenshotLoad?.cancel()
    screenshotLoad = nil
  }

  private func show(_ votes: GitbackVotes, on id: String, isVoted: Bool) {
    if isVoted {
      voted.insert(id)
    } else {
      voted.remove(id)
    }
    guard case .loaded(var list) = matches, let index = list.firstIndex(where: { $0.id == id }) else { return }
    list[index].votes = votes
    matches = .loaded(list)
  }

  private func isShowing(_ post: GitbackPost) -> Bool {
    guard case .post(let shown) = result else { return false }
    return shown.id == post.id
  }

  private func accepted(_ new: String, over old: String, limit: Int) -> String {
    isSending ? old : GitbackLimits.cutInsertion(in: new, replacing: old, to: limit)
  }

  private static func trimmed(_ text: String) -> String {
    text.trimmingCharacters(in: .whitespacesAndNewlines)
  }
}
