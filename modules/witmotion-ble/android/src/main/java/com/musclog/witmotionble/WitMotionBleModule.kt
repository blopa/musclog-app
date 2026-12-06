package com.musclog.witmotionble

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.bluetooth.le.BluetoothLeScanner
import android.bluetooth.le.ScanSettings
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

private const val SERVICE_UUID = "0000ffe5-0000-1000-8000-00805f9a34fb"
private const val READ_UUID = "0000ffe4-0000-1000-8000-00805f9a34fb"
private const val WRITE_UUID = "0000ffe9-0000-1000-8000-00805f9a34fb"
private const val NOTIFY_DESCRIPTOR_UUID = "00002902-0000-1000-8000-00805f9b34fb"
private const val DEVICE_PREFIX = "WT"
private const val DEFAULT_SCAN_TIMEOUT_MS = 10_000L
private const val DEFAULT_POLL_INTERVAL_MS = 500L
private const val DATA_BATCH_INTERVAL_MS = 250L
private const val SAVE_COMMAND_DELAY_MS = 100L
private const val REARM_AFTER_LOSS_MS = 250L
private const val REARM_AFTER_FAILURE_MS = 2_000L
private const val GATT_OPERATION_TIMEOUT_MS = 1_000L
private const val MAX_QUEUED_GATT_OPERATIONS = 4
private const val DISCOVERY_UPDATE_INTERVAL_MS = 500L
private const val GATT_PEER_TERMINATED = 19
private const val SCAN_FAILED_TOO_FREQUENTLY = 6
private const val TAG = "WitMotionBle"

private const val PHASE_CONNECTING = "connecting"
private const val PHASE_LINK_UP = "linkUp"
private const val PHASE_NOTIFYING = "notifying"
private const val PHASE_STREAMING = "streaming"
private val LINKED_PHASES = setOf(PHASE_LINK_UP, PHASE_NOTIFYING, PHASE_STREAMING)

private data class WitDeviceInfo(
  val id: String,
  val name: String,
  val localName: String? = null,
  val rssi: Int? = null,
  val lastSeenAt: Long? = null
)

private data class LinkEnd(
  val reason: String,
  val code: String,
  val detail: String? = null
)

private data class LinkInfo(
  val attemptId: String,
  val deviceId: String,
  val phase: String?,
  val end: LinkEnd? = null
)

private data class ScanError(
  val code: String,
  val detail: String? = null
)

private data class LinkTarget(
  val attemptId: String,
  val deviceId: String,
  val rearm: Boolean
)

private data class Vector3(
  val x: Double,
  val y: Double,
  val z: Double
)

private data class LiveData(
  val accel: Vector3? = null,
  val gyro: Vector3? = null,
  val angle: Vector3? = null,
  val magnetic: Vector3? = null,
  val batteryVoltage: Double? = null,
  val batteryPercent: Double? = null,
  val updatedAt: Long? = null
)

private data class WitState(
  val bleState: String = "unknown",
  val isScanning: Boolean = false,
  val connectedDevice: WitDeviceInfo? = null,
  val discoveredDevices: List<WitDeviceInfo> = emptyList(),
  val liveData: LiveData = LiveData(),
  val packetCount: Int = 0,
  val error: String? = null,
  val scanError: ScanError? = null,
  val link: LinkInfo? = null
) {
  val isConnected: Boolean
    get() = link?.phase in LINKED_PHASES

  val status: String
    get() = when {
      link?.phase == PHASE_CONNECTING -> "connecting"
      isConnected -> "connected"
      isScanning -> "scanning"
      error != null -> "error"
      else -> "idle"
    }
}

private sealed class WitPacket {
  abstract val timestamp: Long
  abstract fun toMap(): Map<String, Any?>

  data class Motion(
    override val timestamp: Long,
    val accel: Vector3,
    val gyro: Vector3,
    val angle: Vector3
  ) : WitPacket() {
    override fun toMap(): Map<String, Any?> = mapOf(
      "kind" to "motion",
      "timestamp" to timestamp,
      "accel" to accel.toMap(),
      "gyro" to gyro.toMap(),
      "angle" to angle.toMap()
    )
  }

  data class Magnetic(
    override val timestamp: Long,
    val magnetic: Vector3
  ) : WitPacket() {
    override fun toMap(): Map<String, Any?> = mapOf(
      "kind" to "magnetic",
      "timestamp" to timestamp,
      "magnetic" to magnetic.toMap()
    )
  }

  data class Battery(
    override val timestamp: Long,
    val voltage: Double,
    val percent: Double
  ) : WitPacket() {
    override fun toMap(): Map<String, Any?> = mapOf(
      "kind" to "battery",
      "timestamp" to timestamp,
      "voltage" to voltage,
      "percent" to percent
    )
  }
}

private fun WitDeviceInfo.toMap(): Map<String, Any?> = mapOf(
  "id" to id,
  "name" to name,
  "localName" to localName,
  "rssi" to rssi,
  "lastSeenAt" to lastSeenAt
)

private fun LinkEnd.toMap(): Map<String, Any?> = mapOf(
  "reason" to reason,
  "code" to code,
  "detail" to detail
)

private fun LinkInfo.toMap(): Map<String, Any?> = mapOf(
  "attemptId" to attemptId,
  "deviceId" to deviceId,
  "phase" to phase,
  "end" to end?.toMap()
)

private fun ScanError.toMap(): Map<String, Any?> = mapOf("code" to code, "detail" to detail)

private fun Vector3.toMap(): Map<String, Any?> = mapOf("x" to x, "y" to y, "z" to z)

private fun LiveData.toMap(): Map<String, Any?> = mapOf(
  "accel" to accel?.toMap(),
  "gyro" to gyro?.toMap(),
  "angle" to angle?.toMap(),
  "magnetic" to magnetic?.toMap(),
  "batteryVoltage" to batteryVoltage,
  "batteryPercent" to batteryPercent,
  "updatedAt" to updatedAt
)

private fun WitState.toMap(): Map<String, Any?> = mapOf(
  "status" to status,
  "bleState" to bleState,
  "isScanning" to isScanning,
  "isConnected" to isConnected,
  "connectedDevice" to connectedDevice?.toMap(),
  "discoveredDevices" to discoveredDevices.map { it.toMap() },
  "liveData" to liveData.toMap(),
  "packetCount" to packetCount,
  "error" to error,
  "scanError" to scanError?.toMap(),
  "link" to link?.toMap()
)

private fun ByteArray.readShortLE(offset: Int): Short {
  val low = this[offset].toInt() and 0xff
  val high = this[offset + 1].toInt() and 0xff
  return ((high shl 8) or low).toShort()
}

private fun Short.toSignedDouble(scale: Double): Double = toInt() / 32768.0 * scale

private fun batteryPercentFromVoltage(v: Double): Double {
  return when {
    v > 3.96 -> 100.0
    v > 3.93 -> 90.0
    v > 3.87 -> 75.0
    v > 3.82 -> 60.0
    v > 3.79 -> 50.0
    v > 3.77 -> 40.0
    v > 3.73 -> 30.0
    v > 3.70 -> 20.0
    v > 3.68 -> 15.0
    v > 3.50 -> 10.0
    v > 3.40 -> 5.0
    else -> 0.0
  }
}

private fun formatDisplayData(data: LiveData): String {
  fun fmt(value: Double?, digits: Int): String {
    if (value == null) {
      return "0"
    }
    return "%.${digits}f".format(value)
  }

  return buildString {
    append("AccX: ").append(fmt(data.accel?.x, 3)).append('\n')
    append("AccY: ").append(fmt(data.accel?.y, 3)).append('\n')
    append("AccZ: ").append(fmt(data.accel?.z, 3)).append('\n')
    append("AsX: ").append(fmt(data.gyro?.x, 3)).append('\n')
    append("AsY: ").append(fmt(data.gyro?.y, 3)).append('\n')
    append("AsZ: ").append(fmt(data.gyro?.z, 3)).append('\n')
    append("AngleX: ").append(fmt(data.angle?.x, 2)).append('\n')
    append("AngleY: ").append(fmt(data.angle?.y, 2)).append('\n')
    append("AngleZ: ").append(fmt(data.angle?.z, 2)).append('\n')
    append("HX: ").append(data.magnetic?.x ?: 0.0).append('\n')
    append("HY: ").append(data.magnetic?.y ?: 0.0).append('\n')
    append("HZ: ").append(data.magnetic?.z ?: 0.0).append('\n')
    append("Electricity: ").append(data.batteryPercent ?: 0.0)
  }
}

private fun parsePacket(bytes: ByteArray, timestamp: Long = System.currentTimeMillis()): WitPacket? {
  if (bytes.size < 20 || bytes[0] != 0x55.toByte()) {
    return null
  }
  return when (bytes[1]) {
    0x61.toByte() -> {
      val accel = Vector3(
        bytes.readShortLE(2).toSignedDouble(16.0),
        bytes.readShortLE(4).toSignedDouble(16.0),
        bytes.readShortLE(6).toSignedDouble(16.0)
      )
      val gyro = Vector3(
        bytes.readShortLE(8).toSignedDouble(2000.0),
        bytes.readShortLE(10).toSignedDouble(2000.0),
        bytes.readShortLE(12).toSignedDouble(2000.0)
      )
      val angle = Vector3(
        bytes.readShortLE(14).toSignedDouble(180.0),
        bytes.readShortLE(16).toSignedDouble(180.0),
        bytes.readShortLE(18).toSignedDouble(180.0)
      )
      WitPacket.Motion(timestamp, accel, gyro, angle)
    }

    0x71.toByte() -> {
      when (bytes[2].toInt() and 0xff) {
        58 -> {
          val magnetic = Vector3(
            bytes.readShortLE(4).toInt() / 120.0,
            bytes.readShortLE(6).toInt() / 120.0,
            bytes.readShortLE(8).toInt() / 120.0
          )
          WitPacket.Magnetic(timestamp, magnetic)
        }

        100 -> {
          val voltage = bytes.readShortLE(4).toInt() / 100.0
          WitPacket.Battery(timestamp, voltage, batteryPercentFromVoltage(voltage))
        }

        else -> null
      }
    }

    else -> null
  }
}

class WitMotionBleModule : Module() {
  private val mainHandler = Handler(Looper.getMainLooper())
  private val deviceMap = ConcurrentHashMap<String, BluetoothDevice>()
  private val discoveryUpdatedAt = ConcurrentHashMap<String, Long>()
  private val stateLock = Any()
  private val batchLock = Any()
  private val linkLock = Any()
  private val attemptCounter = AtomicInteger()
  @Volatile private var state = WitState()

  private var bluetoothAdapter: BluetoothAdapter? = null
  private var bluetoothLeScanner: BluetoothLeScanner? = null
  private var scanCallback: ScanCallback? = null
  private var scanStopRunnable: Runnable? = null
  private var batchFlushRunnable: Runnable? = null
  private val pendingPackets = ArrayList<WitPacket>()
  private var pendingAttemptId: String? = null
  @Volatile private var linkTarget: LinkTarget? = null
  private var rearmRunnable: Runnable? = null
  private var adapterReceiver: BroadcastReceiver? = null
  @Volatile private var activeSession: DeviceSession? = null
  @Volatile private var destroyed = false

  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context is not available")

  override fun definition() = ModuleDefinition {
    Name("WitMotionBle")

    Events("onStateChanged", "onDataBatch", "onDeviceFound", "onLinkChanged", "onError")

    OnDestroy {
      // Set first: the cleanup below updates state, and an event posted now would run after the
      // module registry is gone. sendEvent then throws on the main thread and kills the process
      // (every JS reload, restore and fatal JS error went through here). See docs/FIXES.md.
      destroyed = true
      stopScan()
      disconnectInternal()
      unregisterAdapterReceiver()
      clearPendingBatch()
      mainHandler.removeCallbacksAndMessages(null)
      bluetoothLeScanner = null
      bluetoothAdapter = null
    }

    Function("requestPermissions") {
      checkPermissions()
    }

    Function("watchAdapter") {
      watchAdapter()
    }

    AsyncFunction("requestEnableBluetooth") {
      requestEnableBluetooth()
    }

    AsyncFunction("startScan") { options: Map<String, Any?>? ->
      startScanInternal(options)
    }

    Function("stopScan") {
      stopScan()
    }

    AsyncFunction("connect") { deviceId: String, options: Map<String, Any?>? ->
      connectInternal(deviceId, options).toMap()
    }

    AsyncFunction("disconnect") {
      disconnectInternal()
    }

    Function("reset") {
      sendCommand(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x00, 0x01, 0x00), false)
    }

    Function("setOutputRate") { value: Int ->
      val code = when (value) {
        1 -> 3
        5 -> 5
        10 -> 6
        50 -> 8
        100 -> 9
        200 -> 11
        else -> return@Function
      }
      sendCommand(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x03, code.toByte(), 0x00), true)
    }

    Function("setBandwidth") { value: Int ->
      val code = when (value) {
        5 -> 7
        10 -> 6
        20 -> 5
        42 -> 4
        98 -> 3
        188 -> 2
        else -> return@Function
      }
      sendCommand(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x1f, code.toByte(), 0x00), true)
    }

    Function("setAngleZero") {
      sendCommand(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x01, 0x08, 0x00), false)
    }

    Function("startMagCalibration") {
      sendCommand(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x01, 0x07, 0x00), false)
    }

    Function("stopMagCalibration") {
      sendCommand(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x01, 0x00, 0x00), true)
    }

    Function("requestMagneticField") {
      sendCommand(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x27, 0x3a, 0x00), false)
    }

    Function("requestBattery") {
      sendCommand(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x27, 0x64, 0x00), false)
    }

    Function("sendRawCommand") { bytes: List<Int>, persist: Boolean? ->
      sendCommand(ByteArray(bytes.size) { bytes[it].toByte() }, persist ?: false)
    }

    AsyncFunction<Map<String, Any?>>("getState") {
      snapshot().toMap()
    }
  }

  private fun snapshot(): WitState = synchronized(stateLock) { state }

  private fun updateState(emit: Boolean = true, mutator: (WitState) -> WitState) {
    val next = synchronized(stateLock) {
      state = mutator(state)
      state
    }
    if (emit) {
      postState(next)
    }
  }

  /**
   * The one way this module talks to JS. Events go out on the main thread, so one can still be
   * queued when the React instance is torn down; once destroyed nothing is sent, and a send that
   * fails anyway is logged instead of crashing the app.
   */
  private fun emit(name: String, body: Map<String, Any?>) {
    if (destroyed) {
      return
    }

    mainHandler.post {
      if (destroyed) {
        return@post
      }

      try {
        sendEvent(name, body)
      } catch (error: Exception) {
        Log.w(TAG, "Dropped $name: the JS runtime is gone", error)
      }
    }
  }

  private fun postState(next: WitState) {
    emit("onStateChanged", next.toMap())
  }

  private fun postScanError(code: String, message: String, detail: String? = null) {
    updateState {
      it.copy(isScanning = false, error = message, scanError = ScanError(code, detail))
    }
    emit("onError", mapOf("message" to message))
  }

  private fun clearPendingBatch() {
    synchronized(batchLock) {
      batchFlushRunnable?.let { mainHandler.removeCallbacks(it) }
      batchFlushRunnable = null
      pendingPackets.clear()
      pendingAttemptId = null
    }
  }

  private fun enqueuePackets(attemptId: String, packets: List<WitPacket>) {
    if (packets.isEmpty()) {
      return
    }

    var scheduled: Runnable? = null
    synchronized(batchLock) {
      if (pendingAttemptId != attemptId) {
        pendingPackets.clear()
        pendingAttemptId = attemptId
      }

      pendingPackets.addAll(packets)
      if (batchFlushRunnable == null) {
        scheduled = Runnable { flushPendingBatch() }
        batchFlushRunnable = scheduled
      }
    }

    scheduled?.let { mainHandler.postDelayed(it, DATA_BATCH_INTERVAL_MS) }
  }

  private fun flushPendingBatch() {
    var attemptId: String? = null
    val batch = synchronized(batchLock) {
      if (pendingPackets.isEmpty()) {
        batchFlushRunnable = null
        return
      }

      attemptId = pendingAttemptId
      val snapshot = pendingPackets.toList()
      pendingPackets.clear()
      batchFlushRunnable = null
      snapshot
    }

    val mergedLiveData = mergePacketsIntoLiveData(batch)
    val nextState = synchronized(stateLock) {
      val next = state.copy(
        liveData = mergedLiveData,
        packetCount = state.packetCount + batch.size,
        error = null
      )
      state = next
      next
    }

    emit(
      "onDataBatch",
      mapOf(
        "attemptId" to attemptId,
        "packets" to batch.map { it.toMap() },
        "packetCountDelta" to batch.size,
        "packetCountTotal" to nextState.packetCount,
        "liveData" to mergedLiveData.toMap(),
        "receivedAt" to System.currentTimeMillis()
      )
    )

    synchronized(batchLock) {
      if (pendingPackets.isNotEmpty() && batchFlushRunnable == null) {
        batchFlushRunnable = Runnable { flushPendingBatch() }
        mainHandler.postDelayed(batchFlushRunnable!!, DATA_BATCH_INTERVAL_MS)
      }
    }
  }

  private fun mergePacketsIntoLiveData(packets: List<WitPacket>): LiveData {
    var nextLiveData = snapshot().liveData

    packets.forEach { packet ->
      nextLiveData = when (packet) {
        is WitPacket.Motion -> nextLiveData.copy(
          accel = packet.accel,
          gyro = packet.gyro,
          angle = packet.angle,
          updatedAt = packet.timestamp
        )

        is WitPacket.Magnetic -> nextLiveData.copy(
          magnetic = packet.magnetic,
          updatedAt = packet.timestamp
        )

        is WitPacket.Battery -> nextLiveData.copy(
          batteryVoltage = packet.voltage,
          batteryPercent = packet.percent,
          updatedAt = packet.timestamp
        )
      }
    }

    return nextLiveData
  }

  private fun ensureBluetoothAdapter(): BluetoothAdapter? {
    val adapter = BluetoothAdapter.getDefaultAdapter()
    bluetoothAdapter = adapter
    bluetoothLeScanner = adapter?.bluetoothLeScanner
    val bleState = when {
      adapter == null -> "unsupported"
      adapter.isEnabled -> "poweredOn"
      else -> "poweredOff"
    }
    updateState { it.copy(bleState = bleState) }
    return adapter
  }

  private fun watchAdapter(): String {
    val ctx = appContext.reactContext ?: return "unknown"
    if (!ctx.packageManager.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)) {
      updateState { it.copy(bleState = "unsupported") }
      return "unsupported"
    }

    registerAdapterReceiver()
    ensureBluetoothAdapter()
    return snapshot().bleState
  }

  private fun registerAdapterReceiver() {
    synchronized(linkLock) {
      if (adapterReceiver != null || destroyed) {
        return
      }

      val ctx = appContext.reactContext?.applicationContext ?: return
      val receiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
          when (intent?.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR)) {
            BluetoothAdapter.STATE_TURNING_OFF, BluetoothAdapter.STATE_OFF -> handlePowerOff()
            BluetoothAdapter.STATE_ON -> handlePowerOn()
          }
        }
      }

      ContextCompat.registerReceiver(
        ctx,
        receiver,
        IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED),
        ContextCompat.RECEIVER_NOT_EXPORTED
      )
      adapterReceiver = receiver
    }
  }

  private fun unregisterAdapterReceiver() {
    synchronized(linkLock) {
      val receiver = adapterReceiver ?: return
      adapterReceiver = null
      try {
        appContext.reactContext?.applicationContext?.unregisterReceiver(receiver)
      } catch (error: IllegalArgumentException) {
        Log.w(TAG, "Adapter receiver was already unregistered", error)
      }
    }
  }

  private fun handlePowerOff() {
    if (snapshot().isScanning) {
      stopScan()
      postScanError("bluetoothOff", "Bluetooth is turned off")
    }
    updateState { it.copy(bleState = "poweredOff") }

    synchronized(linkLock) {
      cancelRearm()
      activeSession?.close()
      activeSession = null
      val target = linkTarget ?: return
      if (snapshot().link?.phase != null) {
        endLink(target, "bluetoothOff", "bluetoothOff")
      }
    }
  }

  private fun handlePowerOn() {
    updateState { it.copy(bleState = "poweredOn") }

    synchronized(linkLock) {
      val target = linkTarget ?: return
      if (target.rearm && activeSession == null) {
        openSession(target, autoConnect = true)
      }
    }
  }

  @SuppressLint("MissingPermission")
  private fun requestEnableBluetooth(): Boolean {
    val activity = appContext.currentActivity ?: return false
    return try {
      activity.startActivity(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE))
      true
    } catch (error: Exception) {
      Log.w(TAG, "Could not ask to turn Bluetooth on", error)
      false
    }
  }

  private fun checkPermissions(): Boolean {
    val ctx = appContext.reactContext ?: return false

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val scanGranted = ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_SCAN) ==
        PackageManager.PERMISSION_GRANTED
      val connectGranted = ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_CONNECT) ==
        PackageManager.PERMISSION_GRANTED
      return scanGranted && connectGranted
    }

    return ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) ==
      PackageManager.PERMISSION_GRANTED
  }

  @SuppressLint("MissingPermission")
  private fun startScanInternal(options: Map<String, Any?>?): Boolean {
    registerAdapterReceiver()
    val adapter = ensureBluetoothAdapter() ?: run {
      postScanError("unsupported", "Bluetooth is not supported on this device")
      return false
    }

    if (!adapter.isEnabled) {
      postScanError("bluetoothOff", "Bluetooth is turned off")
      return false
    }

    if (!checkPermissions()) {
      postScanError("accessDenied", "Bluetooth permissions were denied")
      return false
    }

    val scanner = bluetoothLeScanner ?: adapter.bluetoothLeScanner ?: run {
      postScanError("scanFailed", "Bluetooth LE scanner is not available")
      return false
    }

    val autoConnect = options?.get("autoConnect") as? Boolean ?: true
    val namePrefix = options?.get("namePrefix") as? String ?: DEVICE_PREFIX
    val timeoutMs = when (val value = options?.get("timeoutMs")) {
      is Number -> value.toLong()
      else -> DEFAULT_SCAN_TIMEOUT_MS
    }

    stopScan()
    discoveryUpdatedAt.clear()
    updateState {
      it.copy(isScanning = true, error = null, scanError = null, discoveredDevices = emptyList())
    }

    val callback = object : ScanCallback() {
      override fun onScanResult(callbackType: Int, result: ScanResult) {
        val device = result.device ?: return
        val deviceName = device.name ?: result.scanRecord?.deviceName ?: device.address
        if (!deviceName.startsWith(namePrefix)) {
          return
        }

        deviceMap[device.address] = device
        val now = System.currentTimeMillis()
        val updatedAt = discoveryUpdatedAt[device.address]
        if (updatedAt != null && now - updatedAt < DISCOVERY_UPDATE_INTERVAL_MS) {
          return
        }
        discoveryUpdatedAt[device.address] = now

        val summary = WitDeviceInfo(
          id = device.address,
          name = deviceName,
          localName = deviceName,
          rssi = result.rssi,
          lastSeenAt = now
        )
        updateState { current ->
          val others = current.discoveredDevices.map { if (it.id == summary.id) summary else it }
          if (updatedAt != null) {
            current.copy(discoveredDevices = others)
          } else {
            current.copy(discoveredDevices = current.discoveredDevices + summary)
          }
        }

        if (updatedAt == null) {
          emit("onDeviceFound", summary.toMap())

          if (autoConnect && linkTarget == null) {
            connectInternal(device.address, null)
          }
        }
      }

      override fun onScanFailed(errorCode: Int) {
        val code = if (errorCode == SCAN_FAILED_TOO_FREQUENTLY) "scanThrottled" else "scanFailed"
        postScanError(code, "Bluetooth scan failed with error code $errorCode", errorCode.toString())
      }
    }
    scanCallback = callback

    val scanMode = if (snapshot().isConnected) {
      ScanSettings.SCAN_MODE_BALANCED
    } else {
      ScanSettings.SCAN_MODE_LOW_LATENCY
    }
    val settings = ScanSettings.Builder()
      .setScanMode(scanMode)
      .setReportDelay(0)
      .build()

    scanner.startScan(null, settings, callback)
    scanStopRunnable = Runnable { stopScan() }
    mainHandler.postDelayed(scanStopRunnable!!, timeoutMs)
    return true
  }

  @SuppressLint("MissingPermission")
  private fun stopScan() {
    val scanner = bluetoothLeScanner ?: bluetoothAdapter?.bluetoothLeScanner
    val callback = scanCallback
    if (scanner != null && callback != null && bluetoothAdapter?.isEnabled == true) {
      scanner.stopScan(callback)
    }
    scanCallback = null
    scanStopRunnable?.let { mainHandler.removeCallbacks(it) }
    scanStopRunnable = null
    updateState { it.copy(isScanning = false) }
  }

  @SuppressLint("MissingPermission")
  private fun connectInternal(deviceId: String, options: Map<String, Any?>?): WitDeviceInfo {
    registerAdapterReceiver()
    val requestedAttemptId = options?.get("attemptId") as? String
    val target = LinkTarget(
      attemptId = requestedAttemptId ?: "native-${attemptCounter.incrementAndGet()}",
      deviceId = deviceId,
      rearm = options?.get("rearm") as? Boolean ?: false
    )

    synchronized(linkLock) {
      val current = snapshot()
      val linked = current.connectedDevice?.takeIf { it.id == deviceId && current.isConnected }
      if (requestedAttemptId == null && linked != null) {
        return linked
      }

      disconnectInternal()
      linkTarget = target
      stopScan()
      openSession(target, autoConnect = false)
      return snapshot().connectedDevice ?: WitDeviceInfo(id = deviceId, name = deviceId)
    }
  }

  @SuppressLint("MissingPermission")
  private fun openSession(target: LinkTarget, autoConnect: Boolean) {
    if (destroyed) {
      return
    }

    val adapter = ensureBluetoothAdapter() ?: run {
      endLink(target, "failed", "unsupported")
      return
    }

    if (!checkPermissions()) {
      endLink(target, "failed", "accessDenied")
      return
    }

    if (!adapter.isEnabled) {
      endLink(target, "bluetoothOff", "bluetoothOff")
      return
    }

    val device = deviceMap[target.deviceId] ?: try {
      adapter.getRemoteDevice(target.deviceId)
    } catch (error: IllegalArgumentException) {
      endLink(target, "failed", "deviceNotFound", error.message)
      return
    }

    val name = device.name ?: device.address
    val summary = WitDeviceInfo(id = device.address, name = name, localName = name)
    val session = DeviceSession(target, device, summary)
    activeSession = session
    setPhase(session, PHASE_CONNECTING)
    session.connect(autoConnect)
  }

  private fun setPhase(session: DeviceSession, phase: String) {
    if (activeSession !== session) {
      return
    }

    val link = LinkInfo(session.target.attemptId, session.target.deviceId, phase)
    updateState {
      if (phase == PHASE_CONNECTING) {
        it.copy(
          link = link,
          connectedDevice = session.summary,
          liveData = LiveData(),
          packetCount = 0,
          error = null
        )
      } else {
        it.copy(link = link, connectedDevice = session.summary, error = null)
      }
    }
    emit("onLinkChanged", link.toMap())
  }

  private fun endLink(target: LinkTarget, reason: String, code: String, detail: String? = null) {
    clearPendingBatch()
    val link = LinkInfo(target.attemptId, target.deviceId, null, LinkEnd(reason, code, detail))
    val message = if (reason == "requested") null else "Bluetooth link ended: $code"
    updateState {
      it.copy(
        link = link,
        connectedDevice = null,
        liveData = LiveData(),
        packetCount = 0,
        error = message
      )
    }
    emit("onLinkChanged", link.toMap())
  }

  private fun handleSessionEnded(
    session: DeviceSession,
    reason: String,
    code: String,
    detail: String?,
    canRearm: Boolean = true
  ) {
    synchronized(linkLock) {
      if (activeSession !== session) {
        return
      }

      session.close()
      activeSession = null
      endLink(session.target, reason, code, detail)

      if (canRearm && session.target.rearm && linkTarget === session.target) {
        val delayMs = if (reason == "lost") REARM_AFTER_LOSS_MS else REARM_AFTER_FAILURE_MS
        scheduleRearm(session.target, delayMs)
      }
    }
  }

  private fun scheduleRearm(target: LinkTarget, delayMs: Long) {
    cancelRearm()
    val runnable = Runnable {
      synchronized(linkLock) {
        if (linkTarget === target && activeSession == null) {
          openSession(target, autoConnect = true)
        }
      }
    }
    rearmRunnable = runnable
    mainHandler.postDelayed(runnable, delayMs)
  }

  private fun cancelRearm() {
    rearmRunnable?.let { mainHandler.removeCallbacks(it) }
    rearmRunnable = null
  }

  private fun disconnectInternal(): Boolean {
    synchronized(linkLock) {
      cancelRearm()
      clearPendingBatch()
      val target = linkTarget
      linkTarget = null
      activeSession?.close()
      activeSession = null

      if (target != null) {
        endLink(target, "requested", "linkLost")
      }
    }
    return true
  }

  private fun sendCommand(data: ByteArray, save: Boolean) {
    activeSession?.sendData(data, save)
  }

  private inner class DeviceSession(
    val target: LinkTarget,
    private val device: BluetoothDevice,
    val summary: WitDeviceInfo
  ) {
    @Volatile private var gatt: BluetoothGatt? = null
    @Volatile private var readCharacteristic: BluetoothGattCharacteristic? = null
    @Volatile private var writeCharacteristic: BluetoothGattCharacteristic? = null
    @Volatile private var running = true
    @Volatile private var linkedUp = false
    @Volatile private var streaming = false

    private val operations = ArrayDeque<(BluetoothGatt) -> Boolean>()
    private var operationInFlight = false
    private var pollRunnable: Runnable? = null
    private var pollTick = 0
    private val operationTimeout = Runnable { completeOperation() }

    private val gattCallback = object : BluetoothGattCallback() {
      @SuppressLint("MissingPermission")
      override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) {
        super.onConnectionStateChange(gatt, status, newState)
        if (!running) {
          return
        }

        if (newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
          linkedUp = true
          this@DeviceSession.gatt = gatt
          synchronized(linkLock) { setPhase(this@DeviceSession, PHASE_LINK_UP) }
          gatt.discoverServices()
          return
        }

        if (newState == BluetoothProfile.STATE_DISCONNECTED) {
          val reason = if (linkedUp) "lost" else "failed"
          val code = when {
            !linkedUp -> "connectFailed"
            status == GATT_PEER_TERMINATED -> "turnedOff"
            else -> "linkLost"
          }
          handleSessionEnded(this@DeviceSession, reason, code, "gatt $status")
        }
      }

      override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) {
        if (!running) {
          return
        }

        if (status != BluetoothGatt.GATT_SUCCESS) {
          handleSessionEnded(this@DeviceSession, "failed", "connectFailed", "discovery $status")
          return
        }

        val services: List<BluetoothGattService> = gatt.services
        val characteristics = services
          .firstOrNull { it.uuid.toString().equals(SERVICE_UUID, ignoreCase = true) }
          ?.characteristics
          .orEmpty()
        val read = characteristics.firstOrNull { it.uuid.toString().equals(READ_UUID, true) }
        val write = characteristics.firstOrNull { it.uuid.toString().equals(WRITE_UUID, true) }

        if (read == null || write == null) {
          handleSessionEnded(this@DeviceSession, "failed", "serviceNotFound", null, canRearm = false)
          return
        }

        readCharacteristic = read
        writeCharacteristic = write
        enableNotifications(read)
      }

      override fun onDescriptorWrite(
        gatt: BluetoothGatt,
        descriptor: BluetoothGattDescriptor,
        status: Int
      ) {
        if (!running) {
          return
        }

        mainHandler.post { completeOperation() }

        if (status != BluetoothGatt.GATT_SUCCESS) {
          handleSessionEnded(this@DeviceSession, "failed", "notifyFailed", "descriptor $status")
          return
        }

        onNotificationsEnabled()
      }

      override fun onCharacteristicWrite(
        gatt: BluetoothGatt,
        characteristic: BluetoothGattCharacteristic,
        status: Int
      ) {
        mainHandler.post { completeOperation() }
      }

      override fun onCharacteristicChanged(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic) {
        if (!running) {
          return
        }
        if (!characteristic.uuid.toString().equals(READ_UUID, ignoreCase = true)) {
          return
        }

        handleIncomingBytes(characteristic.value)
      }
    }

    @SuppressLint("MissingPermission")
    fun connect(autoConnect: Boolean) {
      gatt = device.connectGatt(context, autoConnect, gattCallback, BluetoothDevice.TRANSPORT_LE)
      if (gatt == null) {
        mainHandler.post { handleSessionEnded(this, "failed", "connectFailed", "no gatt client") }
      }
    }

    @SuppressLint("MissingPermission")
    fun close() {
      running = false
      mainHandler.post {
        pollRunnable?.let { mainHandler.removeCallbacks(it) }
        pollRunnable = null
        mainHandler.removeCallbacks(operationTimeout)
        operations.clear()
        operationInFlight = false
      }
      disableNotifications()
      try {
        gatt?.disconnect()
      } finally {
        gatt?.close()
        gatt = null
        readCharacteristic = null
        writeCharacteristic = null
      }
    }

    @SuppressLint("MissingPermission")
    private fun disableNotifications() {
      val gattRef = gatt ?: return
      val readRef = readCharacteristic ?: return

      try {
        gattRef.setCharacteristicNotification(readRef, false)
        val descriptor = readRef.getDescriptor(UUID.fromString(NOTIFY_DESCRIPTOR_UUID))
        if (descriptor != null) {
          descriptor.value = BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE
          gattRef.writeDescriptor(descriptor)
        }
      } catch (_: Throwable) {
        // Best-effort shutdown; the connection teardown below still stops the session.
      }
    }

    @SuppressLint("MissingPermission")
    private fun enableNotifications(read: BluetoothGattCharacteristic) {
      val descriptor = read.getDescriptor(UUID.fromString(NOTIFY_DESCRIPTOR_UUID))
      gatt?.setCharacteristicNotification(read, true)

      if (descriptor == null) {
        onNotificationsEnabled()
        return
      }

      enqueueOperation { gattRef ->
        descriptor.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
        gattRef.writeDescriptor(descriptor)
      }
    }

    private fun onNotificationsEnabled() {
      synchronized(linkLock) {
        if (!streaming) {
          setPhase(this, PHASE_NOTIFYING)
        }
      }
      mainHandler.post { startPolling() }
    }

    private fun enqueueOperation(operation: (BluetoothGatt) -> Boolean) {
      mainHandler.post {
        if (!running) {
          return@post
        }

        operations.addLast(operation)
        runNextOperation()
      }
    }

    private fun runNextOperation() {
      if (operationInFlight || !running) {
        return
      }

      val gattRef = gatt ?: return
      val operation = operations.removeFirstOrNull() ?: return
      operationInFlight = true
      mainHandler.postDelayed(operationTimeout, GATT_OPERATION_TIMEOUT_MS)

      val started = try {
        operation(gattRef)
      } catch (error: Throwable) {
        Log.w(TAG, "GATT operation failed", error)
        false
      }

      if (!started) {
        completeOperation()
      }
    }

    private fun completeOperation() {
      mainHandler.removeCallbacks(operationTimeout)
      if (!operationInFlight) {
        return
      }

      operationInFlight = false
      mainHandler.post { runNextOperation() }
    }

    private fun startPolling() {
      if (pollRunnable != null || !running) {
        return
      }

      val runnable = object : Runnable {
        override fun run() {
          if (!running) {
            return
          }

          if (operations.size < MAX_QUEUED_GATT_OPERATIONS) {
            val register = if (pollTick % 2 == 0) 0x3a else 0x64
            sendData(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x27, register.toByte(), 0x00), false)
            pollTick += 1
          }
          mainHandler.postDelayed(this, DEFAULT_POLL_INTERVAL_MS)
        }
      }
      pollRunnable = runnable
      mainHandler.post(runnable)
    }

    @SuppressLint("MissingPermission")
    private fun write(data: ByteArray) {
      enqueueOperation { gattRef ->
        val writeRef = writeCharacteristic
        if (writeRef == null) {
          false
        } else {
          writeRef.value = data
          gattRef.writeCharacteristic(writeRef)
        }
      }
    }

    fun sendData(data: ByteArray, save: Boolean) {
      if (!running) {
        return
      }

      write(data)
      if (save) {
        mainHandler.postDelayed(
          { write(byteArrayOf(0xff.toByte(), 0xaa.toByte(), 0x00, 0x00, 0x00)) },
          SAVE_COMMAND_DELAY_MS
        )
      }
    }

    private fun handleIncomingBytes(value: ByteArray) {
      // Collect raw chunks first so we know the total count before assigning timestamps.
      val arrivalMs = System.currentTimeMillis()
      var offset = 0
      val chunks = ArrayList<ByteArray>()

      while (offset + 20 <= value.size) {
        if (value[offset] != 0x55.toByte()) {
          offset += 1
          continue
        }
        chunks.add(value.copyOfRange(offset, offset + 20))
        offset += 20
      }

      // Spread timestamps backwards from arrivalMs at 10 ms apart (100 Hz nominal).
      // This gives every packet in the notification a distinct, monotonically increasing
      // timestamp even when the OS delivers them all in a single BLE callback.
      val n = chunks.size
      val parsedPackets = ArrayList<WitPacket>(n)
      chunks.forEachIndexed { i, chunk ->
        val t = arrivalMs - (n - 1 - i) * 10L
        val parsed = parsePacket(chunk, t)
        if (parsed != null) parsedPackets.add(parsed)
      }

      if (!streaming && parsedPackets.any { it is WitPacket.Motion }) {
        synchronized(linkLock) {
          streaming = true
          setPhase(this, PHASE_STREAMING)
        }
      }

      enqueuePackets(target.attemptId, parsedPackets)
    }
  }
}
