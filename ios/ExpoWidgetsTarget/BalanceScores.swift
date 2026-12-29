import WidgetKit
import SwiftUI
internal import ExpoWidgets

struct BalanceScores: Widget {
  let name: String = "BalanceScores"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: name, provider: WidgetsTimelineProvider(name: name)) { entry in
      WidgetsEntryView(entry: entry)
    }
    .configurationDisplayName("Balance Scores")
    .description("Shows your training and diet balance scores")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}