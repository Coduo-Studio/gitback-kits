import Foundation
import Testing
@testable import GitbackKitCore

struct GitbackLimitsTests {
  @Test(arguments: [
    ("title", "FeedbackRequest", GitbackLimits.title), ("body", "FeedbackRequest", GitbackLimits.post),
    ("text", "BugRequest", GitbackLimits.post), ("appVersion", "BugRequest", GitbackLimits.appVersion),
    ("message", "SupportRequest", GitbackLimits.supportMessage), ("email", "SupportRequest", GitbackLimits.email),
    ("email", "PostEmailRequest", GitbackLimits.email),
  ])
  func eachLimitIsTheContracts(field: String, schema: String, limit: Int) throws {
    #expect(try Contract.property(field, of: schema)["maxLength"] as? Int == limit)
  }

  @Test(arguments: [
    ("", false), ("sam", false), ("sam@", false), ("@example.com", false), ("sam@example", false),
    ("sam@example.", false), ("sam@@example.com", false), ("sam jones@example.com", false), (".sam@example.com", false),
    ("sam.@example.com", false), ("sam..jones@example.com", false), ("sam@-example.com", false), ("sam@example.c", false),
    ("sam@example.com", true), ("sam.jones+kit@mail.example.co", true), ("o'neil@example.com", true),
  ])
  func anEmailIsValidWhenTheContractTakesIt(email: String, isValid: Bool) throws {
    let pattern = try #require(try Contract.property("email", of: "SupportRequest")["pattern"] as? String)
    #expect(try (Regex(pattern).firstMatch(in: email) != nil) == isValid)
    #expect(GitbackLimits.isEmail(email) == isValid)
  }

  @Test func anEmailOverItsLimitIsNotValid() {
    let end = "@example.com"
    let longest = String(repeating: "a", count: GitbackLimits.email - end.count) + end
    #expect(GitbackLimits.isEmail(longest))
    #expect(!GitbackLimits.isEmail("a" + longest))
  }

  @Test func textInsertedIntoAFullFieldIsCutAndTheRestStays() {
    #expect(GitbackLimits.cutInsertion(in: "abXcd", replacing: "abcd", to: 4) == "abcd")
    #expect(GitbackLimits.cutInsertion(in: "abXYZcd", replacing: "abcd", to: 5) == "abXcd")
    #expect(GitbackLimits.cutInsertion(in: "aaaaa", replacing: "aaaa", to: 4) == "aaaa")
    #expect(GitbackLimits.cutInsertion(in: "abc👍", replacing: "abc", to: 4) == "abc")
  }
}
