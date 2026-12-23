import SwiftUI
import UIKit

extension Notification.Name {
  static let gitbackShake = Notification.Name("gitback.shake")
}

extension UIWindow {
  open override func motionEnded(_ motion: UIEvent.EventSubtype, with event: UIEvent?) {
    super.motionEnded(motion, with: event)
    if motion == .remoteControlPlay { NotificationCenter.default.post(name: .gitbackShake, object: self) }
  }
}

private struct GitbackShake: ViewModifier {
  let isOn: Bool
  let open: (Data?) -> Void

  func body(content: Content) -> some View {
    content.onReceive(NotificationCenter.default.publisher(for: .gitbackShake)) { shake in
      if isOn { open(GitbackScreenshot.capture(shake.object as? UIWindow)) }
    }
  }
}

extension View {
  func gitbackShakeToReport(_ isOn: Bool = false, open: @escaping (Data?) -> Void) -> some View {
    modifier(GitbackShake(isOn: isOn, open: open))
  }
}
