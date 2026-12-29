import WidgetKit
import SwiftUI
internal import ExpoWidgets

@main
struct ExportWidgets0: WidgetBundle {
  var body: some Widget {
    Nutrition()
    SmartCamera()
    LogFood()
    ActivityHeatmap()
    ExportWidgets1().body
  }
}

struct ExportWidgets1: WidgetBundle {
  var body: some Widget {
    Cycle()
    BalanceScores()
    WidgetLiveActivity()
  }
}