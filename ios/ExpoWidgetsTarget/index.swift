import WidgetKit
import SwiftUI
internal import ExpoWidgets

@main
struct ExportWidgets0: WidgetBundle {
  var body: some Widget {
    Nutrition()
    NutritionCompact()
    SmartCamera()
    LogFood()
    ExportWidgets1().body
  }
}

struct ExportWidgets1: WidgetBundle {
  var body: some Widget {
    ActivityHeatmap()
    Cycle()
    BalanceScores()
    WidgetLiveActivity()
  }
}