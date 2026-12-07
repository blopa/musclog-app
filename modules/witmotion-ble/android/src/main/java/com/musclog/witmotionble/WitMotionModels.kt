package com.musclog.witmotionble

internal const val PHASE_CONNECTING = "connecting"
internal const val PHASE_LINK_UP = "linkUp"
internal const val PHASE_NOTIFYING = "notifying"
internal const val PHASE_STREAMING = "streaming"
internal val LINKED_PHASES = setOf(PHASE_LINK_UP, PHASE_NOTIFYING, PHASE_STREAMING)

internal data class WitDeviceInfo(
  val id: String,
  val name: String,
  val localName: String? = null,
  val rssi: Int? = null,
  val lastSeenAt: Long? = null
)

internal data class LinkEnd(
  val reason: String,
  val code: String,
  val detail: String? = null
)

internal data class LinkInfo(
  val attemptId: String,
  val deviceId: String,
  val phase: String?,
  val end: LinkEnd? = null
)

internal data class ScanError(
  val code: String,
  val detail: String? = null
)

internal data class LinkTarget(
  val attemptId: String,
  val deviceId: String,
  val rearm: Boolean
)

internal data class Vector3(
  val x: Double,
  val y: Double,
  val z: Double
)

internal data class LiveData(
  val accel: Vector3? = null,
  val gyro: Vector3? = null,
  val angle: Vector3? = null,
  val magnetic: Vector3? = null,
  val batteryVoltage: Double? = null,
  val batteryPercent: Double? = null,
  val updatedAt: Long? = null
)

internal data class WitState(
  val bleState: String = "unknown",
  val isScanning: Boolean = false,
  val connectedDevice: WitDeviceInfo? = null,
  val discoveredDevices: List<WitDeviceInfo> = emptyList(),
  val liveData: LiveData = LiveData(),
  val packetCount: Int = 0,
  val scanError: ScanError? = null,
  val link: LinkInfo? = null
) {
  val isConnected: Boolean
    get() = link?.phase in LINKED_PHASES
}

internal fun WitDeviceInfo.toMap(): Map<String, Any?> = mapOf(
  "id" to id,
  "name" to name,
  "localName" to localName,
  "rssi" to rssi,
  "lastSeenAt" to lastSeenAt
)

internal fun LinkEnd.toMap(): Map<String, Any?> = mapOf(
  "reason" to reason,
  "code" to code,
  "detail" to detail
)

internal fun LinkInfo.toMap(): Map<String, Any?> = mapOf(
  "attemptId" to attemptId,
  "deviceId" to deviceId,
  "phase" to phase,
  "end" to end?.toMap()
)

internal fun ScanError.toMap(): Map<String, Any?> = mapOf("code" to code, "detail" to detail)

internal fun Vector3.toMap(): Map<String, Any?> = mapOf("x" to x, "y" to y, "z" to z)

internal fun LiveData.toMap(): Map<String, Any?> = mapOf(
  "accel" to accel?.toMap(),
  "gyro" to gyro?.toMap(),
  "angle" to angle?.toMap(),
  "magnetic" to magnetic?.toMap(),
  "batteryVoltage" to batteryVoltage,
  "batteryPercent" to batteryPercent,
  "updatedAt" to updatedAt
)

internal fun WitState.toMap(): Map<String, Any?> = mapOf(
  "bleState" to bleState,
  "isScanning" to isScanning,
  "discoveredDevices" to discoveredDevices.map { it.toMap() },
  "liveData" to liveData.toMap(),
  "packetCount" to packetCount,
  "scanError" to scanError?.toMap(),
  "link" to link?.toMap()
)
