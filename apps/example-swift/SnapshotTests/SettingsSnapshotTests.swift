import SwiftUI
import Testing
import UIKit
@testable import GitbackKitExample

@MainActor
struct SettingsSnapshotTests {
  @Test(arguments: [UIUserInterfaceStyle.light, .dark])
  func settings(style: UIUserInterfaceStyle) async throws {
    try await saveSnapshot(of: SettingsScreen(), named: "settings", style: style)
  }
}
