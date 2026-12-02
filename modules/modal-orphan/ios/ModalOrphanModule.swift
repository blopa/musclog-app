import ExpoModulesCore
import UIKit

// The controller React Native 0.88 presents every `Modal` with; an upgrade that renames it is
// caught by `utils/__tests__/modalOrphan.test.ts`.
private let reactModalControllerClass = "RCTFabricModalHostViewController"

private enum ModalOrphan {
  static func find() -> UIViewController? {
    guard UIApplication.shared.applicationState == .active, let root = rootViewController() else {
      return nil
    }

    guard let top = topPresented(from: root),
      top !== root,
      isSettled(top),
      NSStringFromClass(type(of: top)) == reactModalControllerClass
    else {
      return nil
    }

    return top
  }

  static func identity(of controller: UIViewController) -> String {
    String(UInt(bitPattern: ObjectIdentifier(controller)))
  }

  static func depth(of controller: UIViewController) -> Int {
    var depth = 0
    var current: UIViewController? = controller

    while let presenting = current?.presentingViewController {
      depth += 1
      current = presenting
    }

    return depth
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

public class ModalOrphanModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ModalOrphan")

    AsyncFunction("findOrphan") { () -> [String: Any]? in
      guard let orphan = ModalOrphan.find() else {
        return nil
      }

      return [
        "id": ModalOrphan.identity(of: orphan),
        "contentViews": orphan.view.subviews.count,
        "depth": ModalOrphan.depth(of: orphan),
      ]
    }.runOnQueue(.main)

    AsyncFunction("dismissOrphan") { (id: String, promise: Promise) in
      guard let orphan = ModalOrphan.find(),
        ModalOrphan.identity(of: orphan) == id,
        let presenter = orphan.presentingViewController
      else {
        promise.resolve(false)
        return
      }

      presenter.dismiss(animated: false) {
        promise.resolve(true)
      }
    }.runOnQueue(.main)
  }
}
