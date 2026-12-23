import SwiftUI
import Testing
import UIKit
@testable import GitbackKitExample

enum SnapshotLook: String, CaseIterable, Sendable {
  case flatLight = "flat-light"
  case flatDark = "flat-dark"
  case glassLight = "glass-light"
  case glassDark = "glass-dark"

  var isDark: Bool { self == .flatDark || self == .glassDark }

  var theme: GitbackTheme {
    var theme = GitbackTheme()
    theme.usesGlassWhereAvailable = self == .glassLight || self == .glassDark
    return theme
  }
}

@MainActor
final class SnapshotStage {
  private static let keyboardHeight: CGFloat = 320
  private static let settling: Duration = .milliseconds(500)

  let window: UIWindow

  init(_ view: some View, look: SnapshotLook, theme: GitbackTheme? = nil, isKeyboardUp: Bool = false) throws {
    let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
    window = UIWindow(windowScene: scene)
    window.overrideUserInterfaceStyle = look.isDark ? .dark : .light
    let host = UIHostingController(rootView: view.environment(\.gitbackTheme, theme ?? look.theme))
    window.rootViewController = host
    window.makeKeyAndVisible()
    if isKeyboardUp {
      host.additionalSafeAreaInsets.bottom = Self.keyboardHeight - window.safeAreaInsets.bottom
      let keyboard = UIView(
        frame: CGRect(
          x: 0, y: window.bounds.height - Self.keyboardHeight, width: window.bounds.width,
          height: Self.keyboardHeight))
      keyboard.backgroundColor = .systemGray4
      window.addSubview(keyboard)
    }
  }

  func settle() async throws {
    try await Task.sleep(for: Self.settling)
  }

  func picture() -> UIImage {
    let format = UIGraphicsImageRendererFormat()
    format.scale = 2
    format.preferredRange = .standard
    var isDrawn = false
    let image = UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
      isDrawn = window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    #expect(isDrawn)
    return image
  }

  func save(_ name: String, look: SnapshotLook) throws {
    let folder = URL(filePath: try #require(ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]))
    let image = picture()
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try #require(image.pngData()).write(to: folder.appending(path: "\(name)-\(look.rawValue).png"))
  }

  func close() {
    window.isHidden = true
    window.rootViewController = nil
  }
}
