import Testing
@testable import GitbackKitCore

struct GitbackWordsTests {
  @Test func theWordsAreTheDesigns() throws {
    let modals = try Contract.text("docs/design/modals/README.md").split(whereSeparator: \.isWhitespace).joined(separator: " ")
    let words =
      GitbackAction.allCases.flatMap { [GitbackWords.title(of: $0), GitbackWords.placeholder(of: $0)] } + [
        GitbackWords.shakeToReport, GitbackWords.detailsPlaceholder, GitbackWords.supportEmailPlaceholder,
        GitbackWords.replyEmailPlaceholder, GitbackWords.addScreenshot, GitbackWords.lookingForMatches,
        GitbackWords.cancel, GitbackWords.send, GitbackWords.done, GitbackWords.save, GitbackWords.posted,
        GitbackWords.held, GitbackWords.messageSent, GitbackWords.viewPost, GitbackWords.repliesGoTo,
        GitbackWords.stopEmails, GitbackWords.refused, GitbackWords.overLimit, GitbackWords.offline,
        GitbackWords.vote(14), GitbackWords.voted(15), GitbackWords.voteLabel("{title}"),
        GitbackWords.takeBackVoteLabel("{title}"), GitbackWords.wellReplyTo("{email}"), GitbackWords.notMailed,
      ]
    for word in words {
      #expect(modals.contains(word), "\(word) is not in the design")
    }
  }

  @Test func theOneScreensTabsAndTitleAreTheDesigns() throws {
    let screen = try Contract.text("docs/design/one-screen/README.md")
    #expect(screen.contains(GitbackAction.allCases.map(GitbackWords.tab).joined(separator: ", ")))
    #expect(screen.contains(GitbackWords.pageTitle))
  }

  @Test func aFailureTheDesignDoesNotNameShowsTheOfflineLine() {
    #expect(GitbackWords.line(for: .refused) == "Couldn't post this. Try rewording it.")
    #expect(GitbackWords.line(for: .overLimit) == "Couldn't post this right now. Try again later.")
    let others: [GitbackFailure] = [
      .offline, .invalid, .wrongKey, .boardClosed, .notFound, .screenshotTooLarge, .screenshotNotPNGOrJPEG, .server,
    ]
    for failure in others {
      #expect(GitbackWords.line(for: failure) == "Couldn't send. Try again.")
    }
  }
}
