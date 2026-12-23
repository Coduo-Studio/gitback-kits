import ImageIO
import PhotosUI
import SwiftUI
import UniformTypeIdentifiers

enum GitbackScreenshot {
  nonisolated static let jpegQuality: CGFloat = 0.8
  private nonisolated static let longestSide = 2868

  @MainActor
  static func capture(_ window: UIWindow? = nil) -> Data? {
    guard let window = window ?? keyWindow else { return nil }
    var isDrawn = false
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
      isDrawn = window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
    }
    return isDrawn ? image.jpegData(compressionQuality: jpegQuality) : nil
  }

  static func load(_ photo: PhotosPickerItem) async -> Data? {
    guard let original = try? await photo.loadTransferable(type: Data.self) else { return nil }
    return await Task.detached { jpeg(from: original) }.value
  }

  nonisolated static func jpeg(from original: Data) -> Data? {
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: longestSide,
    ]
    let jpeg = NSMutableData()
    guard let source = CGImageSourceCreateWithData(original as CFData, nil),
      let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
      let file = CGImageDestinationCreateWithData(jpeg as CFMutableData, UTType.jpeg.identifier as CFString, 1, nil)
    else { return nil }
    CGImageDestinationAddImage(file, image, [kCGImageDestinationLossyCompressionQuality: jpegQuality] as CFDictionary)
    return CGImageDestinationFinalize(file) ? jpeg as Data : nil
  }

  @MainActor
  private static var keyWindow: UIWindow? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    return (scenes.first { $0.activationState == .foregroundActive } ?? scenes.first)?.keyWindow
  }
}

struct GitbackScreenshotButton<Label: View>: View {
  let form: GitbackForm
  let kind: GitbackButtonKind
  @Binding var isPicking: Bool
  @ViewBuilder let label: Label

  var body: some View {
    Button {
      isPicking = true
    } label: {
      label
    }
    .buttonStyle(GitbackButtonStyle(kind: kind))
    .disabled(form.isSending)
    .accessibilityLabel(GitbackWords.addScreenshot)
  }
}

private struct GitbackPhotoPicker: ViewModifier {
  let form: GitbackForm
  @Binding var isPicking: Bool
  @State private var photo: PhotosPickerItem?

  func body(content: Content) -> some View {
    content
      .photosPicker(isPresented: $isPicking, selection: $photo, matching: .images)
      .onChange(of: photo) { _, picked in
        guard let picked else { return }
        photo = nil
        form.loadScreenshot { await GitbackScreenshot.load(picked) }
      }
  }
}

extension View {
  func gitbackPhotoPicker(isPicking: Binding<Bool>, form: GitbackForm) -> some View {
    modifier(GitbackPhotoPicker(form: form, isPicking: isPicking))
  }
}

struct GitbackThumbnail: View {
  private static let size = CGSize(width: 48, height: 60)

  let form: GitbackForm
  @Environment(\.gitbackTheme) private var theme

  var body: some View {
    let shape = GitbackTheme.rounded(theme.innerRadius)
    GitbackThumbnailImage(data: form.screenshotLoad == nil ? form.screenshot : nil)
      .frame(width: Self.size.width, height: Self.size.height, alignment: .top)
      .background(theme.quietTint)
      .clipShape(shape)
      .overlay { shape.strokeBorder(theme.muted, lineWidth: 0.5) }
      .accessibilityElement()
      .accessibilityLabel(GitbackWords.screenshot)
      .accessibilityAddTraits(.isImage)
      .overlay(alignment: .topTrailing) { removeButton.offset(x: 18, y: -18) }
      .opacity(form.isSending ? 0.5 : 1)
  }

  private var removeButton: some View {
    Button(action: form.removeScreenshot) {
      Image(systemName: "xmark")
        .font(.system(size: 10, weight: .bold))
        .foregroundStyle(theme.background)
        .frame(width: 24, height: 24)
        .background(theme.text, in: .circle)
        .padding(2)
        .background(theme.background, in: .circle)
        .frame(width: 44, height: 44)
        .contentShape(.rect)
    }
    .buttonStyle(GitbackBareButtonStyle())
    .disabled(form.isSending)
    .accessibilityLabel(GitbackWords.removeScreenshot)
  }
}

private struct GitbackThumbnailImage: View {
  let data: Data?

  var body: some View {
    if let image = data.flatMap({ UIImage(data: $0) }) {
      Image(uiImage: image).resizable().scaledToFill().allowsHitTesting(false)
    } else {
      ProgressView()
    }
  }
}
