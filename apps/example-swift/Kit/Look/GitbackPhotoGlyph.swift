import SwiftUI

struct GitbackPhotoGlyph: View {
  let size: CGFloat

  var body: some View {
    Drawing()
      .stroke(style: StrokeStyle(lineWidth: 1.7 * size / Drawing.grid, lineCap: .round, lineJoin: .round))
      .frame(width: size, height: size)
      .accessibilityHidden(true)
  }

  private struct Drawing: Shape {
    nonisolated static let grid: CGFloat = 20

    nonisolated func path(in rect: CGRect) -> Path {
      var path = Path(roundedRect: CGRect(x: 2.5, y: 3.5, width: 15, height: 13), cornerRadius: 3)
      path.addEllipse(in: CGRect(x: 5.8, y: 6.6, width: 2.8, height: 2.8))
      path.addLines([
        CGPoint(x: 3, y: 14.5), CGPoint(x: 7.2, y: 10.8), CGPoint(x: 10.2, y: 13.3), CGPoint(x: 12.8, y: 11.1),
        CGPoint(x: 17.2, y: 14.7),
      ])
      return path.applying(CGAffineTransform(scaleX: rect.width / Self.grid, y: rect.height / Self.grid))
    }
  }
}
