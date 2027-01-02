package com.werules.logger

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.glance.appwidget.AppWidgetId
import expo.modules.widgets.ExpoWidgetsAppWidgetProvider
import java.util.Calendar
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONObject

private const val ACTION_MIDNIGHT = "com.werules.logger.action.WIDGET_MIDNIGHT"
private const val DELIVERY_WINDOW_MS = 10 * 60 * 1000L

open class DatedWidgetProvider(private val widgetName: String) : ExpoWidgetsAppWidgetProvider(widgetName) {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == ACTION_MIDNIGHT) {
      redraw(context)
      return
    }
    super.onReceive(context, intent)
    // Sent when a widget is placed, after a reboot or app update and every update period.
    if (intent.action == AppWidgetManager.ACTION_APPWIDGET_UPDATE) {
      scheduleRedraw(context)
    }
  }

  private fun placedIds(context: Context) =
    AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, javaClass))

  private fun redraw(context: Context) {
    val ids = placedIds(context)
    if (ids.isEmpty()) return

    scheduleRedraw(context)
    val pending = goAsync()
    CoroutineScope(Dispatchers.Default).launch {
      try {
        ids.forEach { glanceAppWidget.refresh(context.applicationContext, AppWidgetId(it)) }
      } finally {
        pending.finish()
      }
    }
  }

  private fun storedExpiry(context: Context): Long? = runCatching {
    val props = context.getSharedPreferences("expo.modules.widgets", Context.MODE_PRIVATE)
      .getString("__expo_widgets_${widgetName}_props", null)
    JSONObject(props!!).optLong("expiresAt")
  }.getOrNull()?.takeIf { it > System.currentTimeMillis() }

  private fun scheduleRedraw(context: Context) {
    val midnight = Calendar.getInstance().apply {
      add(Calendar.DAY_OF_MONTH, 1)
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }.timeInMillis
    val wakeAt = minOf(midnight, storedExpiry(context) ?: midnight)
    val alarm = PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, javaClass).setAction(ACTION_MIDNIGHT),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    context.getSystemService(AlarmManager::class.java)
      .setWindow(AlarmManager.RTC, wakeAt, DELIVERY_WINDOW_MS, alarm)
  }
}
