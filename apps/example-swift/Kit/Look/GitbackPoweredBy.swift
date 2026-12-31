import SwiftUI

struct GitbackPoweredBy: View {
  let link: URL
  @Environment(\.gitbackTheme) private var theme

  var body: some View {
    Link(destination: link) {
      HStack(spacing: 5) {
        Text(GitbackWords.poweredBy).foregroundStyle(theme.muted)
        GitbackMark().fill(theme.text).frame(width: 14, height: 14)
        Text(GitbackWords.gitbackName).fontWeight(.semibold).foregroundStyle(theme.text)
      }
      .font(.footnote)
      .frame(minHeight: 32)
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(GitbackWords.poweredBy) \(GitbackWords.gitbackName)")
    .accessibilityAddTraits(.isLink)
  }
}

private struct GitbackMark: Shape {
  nonisolated static let grid: CGFloat = 80
  nonisolated static let markOrigin = CGPoint(x: 10, y: 14)

  nonisolated func path(in rect: CGRect) -> Path {
    var path = Path()
    path.move(to: CGPoint(x: 48.64, y: 17.29))
    path.addCurve(
      to: CGPoint(x: 13.79, y: 53.64), control1: CGPoint(x: 28.56, y: 17.29), control2: CGPoint(x: 13.79, y: 33.56))
    path.addCurve(
      to: CGPoint(x: 48.64, y: 90), control1: CGPoint(x: 13.79, y: 73.72), control2: CGPoint(x: 28.56, y: 90))
    path.closeSubpath()
    path.move(to: CGPoint(x: 53.65, y: 17.54))
    path.addArc(
      center: CGPoint(x: 53.65, y: 50.13), radius: 32.59, startAngle: .degrees(-90), endAngle: .degrees(0), clockwise: false)
    path.addLine(to: CGPoint(x: 53.65, y: 50.13))
    path.closeSubpath()
    path.addRoundedRect(
      in: CGRect(x: 53.67, y: 57.03, width: 32.46, height: 33.6), cornerSize: CGSize(width: 2.5, height: 2.5))
    let origin = Self.markOrigin
    return path.applying(
      CGAffineTransform(translationX: -origin.x, y: -origin.y)
        .concatenating(CGAffineTransform(scaleX: rect.width / Self.grid, y: rect.height / Self.grid)))
  }
}
