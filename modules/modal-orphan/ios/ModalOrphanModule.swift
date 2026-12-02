import ExpoModulesCore
import UIKit

// The controller React Native 0.88 presents every `Modal` with; an upgrade that renames it is
// caught by `utils/__tests__/modalOrphan.test.ts`.
private let reactModalControllerClass = "RCTFabricModalHostViewController"

private enum ModalOrphan {
  static func find() -> UIViewController? {
    guard let root = rootViewController(),
      let top = topPresented(from: root),
      isSettled(top),
      NSStringFromClass(type(of: top)) == reactModalControllerClass
    else {
      return nil
    }

    return top
  }

  private static func rootViewController() -> UIViewController? {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .filter { $0.activationState == .foregroundActive }
      .flatMap { $0.windows }
      .first { $0.isKeyWindow }?
      .rootViewController
  }

  private static func topPresented(from root: UIViewController) -> UIViewController? {
    var queue = [root]

    while !queue.isEmpty {
      let controller = queue.removeFirst()

      if var presented = controller.presentedViewController {
        while let next = presented.presentedViewController {
          presented = next
        }

        return presented
      }

      queue.append(contentsOf: controller.children)
    }

    return nil
  }

  private static func isSettled(_ controller: UIViewController) -> Bool {
    !controller.isBeingPresented
      && !controller.isBeingDismissed
      && !controller.isMovingToParent
      && !controller.isMovingFromParent
      && controller.transitionCoordinator == nil
  }
}

private extension UIViewController {
  var orphanId: String {
    String(UInt(bitPattern: ObjectIdentifier(self)))
  }

  var presentationDepth: Int {
    var depth = 0
    var current = presentingViewController

    while let presenter = current {
      depth += 1
      current = presenter.presentingViewController
    }

    return depth
  }
}

public class ModalOrphanModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ModalOrphan")

    AsyncFunction("findOrphan") { () -> [String: Any]? in
      guard let orphan = ModalOrphan.find() else {
        return nil
      }

      return [
        "id": orphan.orphanId,
        "contentViews": orphan.view.subviews.count,
        "depth": orphan.presentationDepth,
      ]
    }.runOnQueue(.main)

    AsyncFunction("dismissOrphan") { (id: String, promise: Promise) in
      guard let orphan = ModalOrphan.find(), orphan.orphanId == id else {
        promise.resolve("gone")
        return
      }

      guard let presenter = orphan.presentingViewController else {
        promise.resolve("blocked")
        return
      }

      presenter.dismiss(animated: false) {
        promise.resolve(orphan.presentingViewController == nil ? "dismissed" : "blocked")
      }
    }.runOnQueue(.main)
  }
}
