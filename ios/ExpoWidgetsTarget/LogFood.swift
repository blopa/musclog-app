import WidgetKit
import SwiftUI
internal import ExpoWidgets

struct LogFood: Widget {
  let name: String = "LogFood"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: name, provider: WidgetsTimelineProvider(name: name)) { entry in
      WidgetsEntryView(entry: entry)
    }
    .configurationDisplayName("Log Food")
    .description("Opens the ways to add food")
    .supportedFamilies([.systemSmall])
  }
}