import SwiftUI
import Testing
import UIKit

@MainActor
func saveSnapshot(of view: some View, named name: String, style: UIUserInterfaceStyle) async throws {
  let folder = URL(filePath: try #require(ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]))
  let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
  let window = UIWindow(windowScene: scene)
  window.overrideUserInterfaceStyle = style
  window.rootViewController = UIHostingController(rootView: view)
  window.makeKeyAndVisible()
  defer { window.isHidden = true }
  try await Task.sleep(for: .milliseconds(500))

  var drawn = false
  let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
    drawn = window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
  }
  #expect(drawn)
  try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
  let suffix = style == .dark ? "dark" : "light"
  try #require(image.pngData()).write(to: folder.appending(path: "\(name)-\(suffix).png"))
}
