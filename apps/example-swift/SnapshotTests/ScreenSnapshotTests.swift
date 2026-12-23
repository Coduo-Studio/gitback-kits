import SwiftUI
import Testing
import UIKit
@testable import GitbackKitExample

@MainActor
@Suite(.serialized)
struct ScreenSnapshotTests {
  private static let brand: GitbackTheme = {
    var theme = GitbackTheme()
    theme.background = Color(red: 0xFB / 255, green: 0xF6 / 255, blue: 0xEC / 255)
    theme.text = Color(red: 0x23 / 255, green: 0x30 / 255, blue: 0x1F / 255)
    theme.accent = Color(red: 0x2F / 255, green: 0x6B / 255, blue: 0x3F / 255)
    theme.muted = Color(red: 0x66 / 255, green: 0x70 / 255, blue: 0x61 / 255)
    theme.radius = 10
    theme.fontName = "Georgia"
    theme.usesGlassWhereAvailable = false
    return theme
  }()

  private let client = GitbackClient(key: "gb_pk_test", transport: DrawnBoard.posting.transport)

  @Test(arguments: [SnapshotLook.flatLight, .flatDark])
  func settings(look: SnapshotLook) async throws {
    let stage = try SnapshotStage(SettingsScreen(client: client, shakeOpens: .modal), look: look)
    defer { stage.close() }
    try await stage.settle()
    try stage.save("settings", look: look)
  }

  @Test(arguments: ScreenState.allCases, SnapshotLook.allCases)
  func modal(state: ScreenState, look: SnapshotLook) async throws {
    try await draw(modal(state), named: "modal-\(state.rawValue)", look: look, isKeyboardUp: state.isKeyboardUp)
  }

  @Test(arguments: ScreenState.allCases, SnapshotLook.allCases)
  func oneScreen(state: ScreenState, look: SnapshotLook) async throws {
    try await draw(page(state), named: "screen-\(state.rawValue)", look: look, isKeyboardUp: state.isKeyboardUp)
  }

  @Test func brandLook() async throws {
    try await draw(
      modal(.requestVoted), named: "modal-brand", look: .flatLight, theme: Self.brand, isKeyboardUp: true)
    try await draw(
      page(.requestVoted), named: "screen-brand", look: .flatLight, theme: Self.brand, isKeyboardUp: true)
  }

  @Test func largeText() async throws {
    try await draw(
      modal(.requestVoted).environment(\.dynamicTypeSize, .accessibility2), named: "modal-large-text",
      look: .flatLight, isKeyboardUp: true)
    try await draw(
      page(.requestVoted).environment(\.dynamicTypeSize, .accessibility2), named: "screen-large-text",
      look: .flatLight, isKeyboardUp: true)
  }

  private func draw(
    _ view: some View, named name: String, look: SnapshotLook, theme: GitbackTheme? = nil, isKeyboardUp: Bool
  ) async throws {
    let stage = try SnapshotStage(view, look: look, theme: theme, isKeyboardUp: isKeyboardUp)
    defer { stage.close() }
    try await stage.settle()
    try stage.save(name, look: look)
  }

  private func modal(_ state: ScreenState) async throws -> some View {
    let form = try await state.form(actions: nil)
    return SettingsScreen(client: client).overlay { GitbackModal(form: form, opensKeyboard: false) {} }
  }

  private func page(_ state: ScreenState) async throws -> some View {
    let form = try await state.form(actions: GitbackAction.allCases)
    return NavigationStack(path: Binding<[Int]>.constant([1])) {
      Text("Settings").navigationTitle("Settings")
        .navigationDestination(for: Int.self) { _ in FeedbackSupportScreen(form: form, opensKeyboard: false) }
    }
  }

  @Test("SWIFT-07 a shake hands over a picture of the window only when the app turned it on", arguments: [true, false])
  func aShakeHandsOverTheWindowOnlyWhenTheAppTurnedItOn(isOn: Bool) async throws {
    var captures: [Data?] = []
    let page = Color.red.gitbackShakeToReport(isOn) { captures.append($0) }
    let stage = try SnapshotStage(page, look: .flatLight)
    defer { stage.close() }
    try await stage.settle()
    stage.window.motionEnded(.motionShake, with: nil)
    try await stage.settle()
    #expect(captures.count == (isOn ? 1 : 0))
    if isOn {
      let captured: Data? = captures.first ?? nil
      let screenshot = try #require(captured)
      let image = try #require(UIImage(data: screenshot))
      #expect(image.size.width == stage.window.bounds.width * UIScreen.main.scale)
    }
  }

  @Test(
    "SWIFT-07 a shake opens the bug with the picture attached, in both shapes",
    arguments: [SettingsScreen.Shape.modal, .oneScreen], [SnapshotLook.glassLight, .glassDark])
  func aShakeOpensTheBugWithTheScreenshot(shape: SettingsScreen.Shape, look: SnapshotLook) async throws {
    let stage = try SnapshotStage(SettingsScreen(client: client, shakeOpens: shape), look: look)
    defer { stage.close() }
    try await stage.settle()
    let mark = UIView(frame: CGRect(x: 0, y: 0, width: stage.window.bounds.width, height: 160))
    mark.backgroundColor = .magenta
    stage.window.addSubview(mark)
    try await stage.settle()
    stage.window.motionEnded(.motionShake, with: nil)
    try await stage.settle()
    mark.removeFromSuperview()
    try await Task.sleep(for: .seconds(1))
    #expect((stage.window.rootViewController?.presentedViewController != nil) == (shape == .modal))
    let markInAttachedPicture = try magentaPixels(in: stage.picture())
    #expect(markInAttachedPicture > 500)
    try stage.save("shake-\(shape == .modal ? "modal" : "screen")", look: look)
  }

  private func magentaPixels(in picture: UIImage) throws -> Int {
    let image = try #require(picture.cgImage)
    var bytes = [UInt8](repeating: 0, count: image.width * image.height * 4)
    let isDrawn = bytes.withUnsafeMutableBytes { buffer in
      guard
        let context = CGContext(
          data: buffer.baseAddress, width: image.width, height: image.height, bitsPerComponent: 8,
          bytesPerRow: image.width * 4, space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
      else { return false }
      context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
      return true
    }
    #expect(isDrawn)
    return stride(from: 0, to: bytes.count, by: 4).count {
      bytes[$0] > 200 && bytes[$0 + 1] < 90 && bytes[$0 + 2] > 200
    }
  }
}
