import WidgetKit
import SwiftUI
internal import ExpoWidgets

struct NutritionCompact: Widget {
  let name: String = "NutritionCompact"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: name, provider: WidgetsTimelineProvider(name: name)) { entry in
      WidgetsEntryView(entry: entry)
    }
    .configurationDisplayName("Nutrition Compact")
    .description("Shows daily calories and macros in half the width")
    .supportedFamilies([.systemSmall])
  }
}