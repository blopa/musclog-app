import ExpoModulesCore
import CoreBluetooth

// MARK: - Constants

private let kServiceUUID  = "0000FFE5-0000-1000-8000-00805F9A34FB"
private let kReadUUID     = "0000FFE4-0000-1000-8000-00805F9A34FB"
private let kWriteUUID    = "0000FFE9-0000-1000-8000-00805F9A34FB"
private let kDevicePrefix  = "WT"
private let kScanTimeoutMs: Double  = 10_000
private let kPollIntervalSec: TimeInterval = 0.5
private let kBatchIntervalSec: TimeInterval = 0.25
private let kSaveCommandDelaySec: TimeInterval = 0.1
private let kRearmAfterLossSec: TimeInterval = 0.25
private let kRearmAfterFailureSec: TimeInterval = 2
private let kDiscoveryUpdateIntervalMs: Int64 = 500
private let kRssiUnavailable = 127

private let kPhaseConnecting = "connecting"
private let kPhaseLinkUp = "linkUp"
private let kPhaseNotifying = "notifying"
private let kPhaseStreaming = "streaming"
private let kLinkedPhases: Set<String> = [kPhaseLinkUp, kPhaseNotifying, kPhaseStreaming]

// MARK: - Data models

private struct DeviceInfo {
  let id: String
  let name: String
  let localName: String?
  let rssi: Int?
  var lastSeenAt: Int64?

  func toDict() -> [String: Any?] {
    ["id": id, "name": name, "localName": localName, "rssi": rssi, "lastSeenAt": lastSeenAt]
  }
}

private struct LinkEnd {
  let reason: String
  let code: String
  let detail: String?

  func toDict() -> [String: Any?] {
    ["reason": reason, "code": code, "detail": detail]
  }
}

private struct LinkInfo {
  let attemptId: String
  let deviceId: String
  let phase: String?
  let end: LinkEnd?

  func toDict() -> [String: Any?] {
    ["attemptId": attemptId, "deviceId": deviceId, "phase": phase, "end": end?.toDict()]
  }
}

private struct ScanError {
  let code: String
  let detail: String?

  func toDict() -> [String: Any?] {
    ["code": code, "detail": detail]
  }
}

private struct LinkTarget {
  let attemptId: String
  let deviceId: String
  let rearm: Bool
}

private struct Vec3 {
  let x: Double
  let y: Double
  let z: Double

  func toDict() -> [String: Any] {
    ["x": x, "y": y, "z": z]
  }
}

private struct LiveData {
  var accel: Vec3?
  var gyro: Vec3?
  var angle: Vec3?
  var magnetic: Vec3?
  var batteryVoltage: Double?
  var batteryPercent: Double?
  var updatedAt: Int64?

  func toDict() -> [String: Any?] {
    [
      "accel": accel?.toDict(),
      "gyro": gyro?.toDict(),
      "angle": angle?.toDict(),
      "magnetic": magnetic?.toDict(),
      "batteryVoltage": batteryVoltage,
      "batteryPercent": batteryPercent,
      "updatedAt": updatedAt,
    ]
  }
}

private struct BleState {
  var bleState: String = "unknown"
  var isScanning: Bool = false
  var connectedDevice: DeviceInfo?
  var discoveredDevices: [DeviceInfo] = []
  var liveData: LiveData = LiveData()
  var packetCount: Int = 0
  var error: String?
  var scanError: ScanError?
  var link: LinkInfo?

  var isConnected: Bool {
    guard let phase = link?.phase else { return false }
    return kLinkedPhases.contains(phase)
  }

  var status: String {
    if link?.phase == kPhaseConnecting { return "connecting" }
    if isConnected { return "connected" }
    if isScanning { return "scanning" }
    return error == nil ? "idle" : "error"
  }

  func toDict() -> [String: Any?] {
    [
      "status": status,
      "bleState": bleState,
      "isScanning": isScanning,
      "isConnected": isConnected,
      "connectedDevice": connectedDevice?.toDict(),
      "discoveredDevices": discoveredDevices.map { $0.toDict() },
      "liveData": liveData.toDict(),
      "packetCount": packetCount,
      "error": error,
      "scanError": scanError?.toDict(),
      "link": link?.toDict(),
    ]
  }
}

private enum WitPacket {
  case motion(ts: Int64, accel: Vec3, gyro: Vec3, angle: Vec3)
  case magnetic(ts: Int64, magnetic: Vec3)
  case battery(ts: Int64, voltage: Double, percent: Double)

  func toDict() -> [String: Any?] {
    switch self {
    case let .motion(ts, a, g, ang):
      return ["kind": "motion", "timestamp": ts,
              "accel": a.toDict(), "gyro": g.toDict(), "angle": ang.toDict()]
    case let .magnetic(ts, m):
      return ["kind": "magnetic", "timestamp": ts, "magnetic": m.toDict()]
    case let .battery(ts, v, p):
      return ["kind": "battery", "timestamp": ts, "voltage": v, "percent": p]
    }
  }
}

// MARK: - Packet parsing

private func readInt16LE(_ bytes: [UInt8], at offset: Int) -> Int16 {
  let lo = UInt16(bytes[offset])
  let hi = UInt16(bytes[offset + 1])
  return Int16(bitPattern: (hi << 8) | lo)
}

private func scaled(_ v: Int16, by factor: Double) -> Double {
  Double(v) / 32768.0 * factor
}

private func batteryPct(fromVoltage v: Double) -> Double {
  if v > 3.96 { return 100 }
  if v > 3.93 { return 90 }
  if v > 3.87 { return 75 }
  if v > 3.82 { return 60 }
  if v > 3.79 { return 50 }
  if v > 3.77 { return 40 }
  if v > 3.73 { return 30 }
  if v > 3.70 { return 20 }
  if v > 3.68 { return 15 }
  if v > 3.50 { return 10 }
  if v > 3.40 { return 5 }
  return 0
}

private func parsePacket(_ bytes: [UInt8], ts: Int64) -> WitPacket? {
  guard bytes.count >= 20, bytes[0] == 0x55 else { return nil }
  switch bytes[1] {
  case 0x61:
    return .motion(
      ts: ts,
      accel: Vec3(x: scaled(readInt16LE(bytes, at: 2),  by: 16),
                  y: scaled(readInt16LE(bytes, at: 4),  by: 16),
                  z: scaled(readInt16LE(bytes, at: 6),  by: 16)),
      gyro:  Vec3(x: scaled(readInt16LE(bytes, at: 8),  by: 2000),
                  y: scaled(readInt16LE(bytes, at: 10), by: 2000),
                  z: scaled(readInt16LE(bytes, at: 12), by: 2000)),
      angle: Vec3(x: scaled(readInt16LE(bytes, at: 14), by: 180),
                  y: scaled(readInt16LE(bytes, at: 16), by: 180),
                  z: scaled(readInt16LE(bytes, at: 18), by: 180))
    )
  case 0x71:
    switch Int(bytes[2]) {
    case 58: // 0x3A — magnetic field
      return .magnetic(ts: ts, magnetic: Vec3(
        x: Double(readInt16LE(bytes, at: 4)) / 120.0,
        y: Double(readInt16LE(bytes, at: 6)) / 120.0,
        z: Double(readInt16LE(bytes, at: 8)) / 120.0
      ))
    case 100: // 0x64 — battery
      let voltage = Double(readInt16LE(bytes, at: 4)) / 100.0
      return .battery(ts: ts, voltage: voltage, percent: batteryPct(fromVoltage: voltage))
    default:
      return nil
    }
  default:
    return nil
  }
}

private func nowMs() -> Int64 {
  Int64(Date().timeIntervalSince1970 * 1000)
}

// MARK: - BLE manager

final class WitMotionBleManager: NSObject {

  // Callbacks into the Expo module
  var onStateChanged: (([String: Any?]) -> Void)?
  var onDataBatch:    (([String: Any?]) -> Void)?
  var onDeviceFound:  (([String: Any?]) -> Void)?
  var onLinkChanged:  (([String: Any?]) -> Void)?
  var onError:        (([String: Any?]) -> Void)?

  // CoreBluetooth. Everything from here to the state lock is touched only on `q`.
  private var central: CBCentralManager?
  private var peripheral: CBPeripheral?
  private var writeChar: CBCharacteristic?
  private var readChar: CBCharacteristic?
  private var discoveredMap: [String: CBPeripheral] = [:]
  private var discoveryUpdatedAt: [String: Int64] = [:]
  private var target: LinkTarget?
  private var streaming = false
  private var rearmGeneration = 0
  private var attemptCounter = 0
  private var authorizationHandlers: [(String) -> Void] = []

  // Serial queue that drives all BLE work and timer callbacks
  private let q = DispatchQueue(label: "com.musclog.witmotionble", qos: .userInitiated)

  // State guarded by stateLock; written only on q or while holding lock
  private let stateLock = NSLock()
  private var state = BleState()

  // Batch buffering
  private let batchLock = NSLock()
  private var pendingPackets: [WitPacket] = []
  private var pendingAttemptId: String?
  private var batchTimer: DispatchSourceTimer?

  // Timers
  private var scanTimer: DispatchSourceTimer?
  private var pollTimer: DispatchSourceTimer?
  private var pollTick = 0

  // Scan options held between startScan and the first didDiscover call
  private var autoConnect = true
  private var namePrefix  = kDevicePrefix

  // MARK: State helpers

  func getStateDict() -> [String: Any?] {
    stateLock.lock(); defer { stateLock.unlock() }
    return state.toDict()
  }

  private func snapshot() -> BleState {
    stateLock.lock(); defer { stateLock.unlock() }
    return state
  }

  private func mutate(emit: Bool = true, _ block: (inout BleState) -> Void) {
    stateLock.lock()
    block(&state)
    let next = state
    stateLock.unlock()
    if emit { onStateChanged?(next.toDict()) }
  }

  private func failScan(_ code: String, detail: String? = nil) {
    let message = "Bluetooth scan failed: \(code)"
    mutate { s in
      s.isScanning = false
      s.error = message
      s.scanError = ScanError(code: code, detail: detail)
    }
    onError?(["message": message])
  }

  // MARK: Authorization and adapter

  static func authorizationName() -> String {
    switch CBManager.authorization {
    case .allowedAlways: return "allowedAlways"
    case .denied:        return "denied"
    case .restricted:    return "restricted"
    default:             return "notDetermined"
    }
  }

  /// Creating a CBCentralManager is what shows the system permission prompt, so callers only get
  /// here once the person asked for Bluetooth or already allowed it.
  private func ensureCentral() -> CBCentralManager {
    if let central { return central }
    let manager = CBCentralManager(
      delegate: self,
      queue: q,
      options: [CBCentralManagerOptionShowPowerAlertKey: false]
    )
    central = manager
    return manager
  }

  func watchAdapter() -> String {
    q.sync {
      _ = ensureCentral()
      return snapshot().bleState
    }
  }

  func requestAuthorization(_ completion: @escaping (String) -> Void) {
    q.async {
      let current = Self.authorizationName()
      if current != "notDetermined" {
        completion(current)
        return
      }
      self.authorizationHandlers.append(completion)
      _ = self.ensureCentral()
    }
  }

  // MARK: Batch

  private func clearBatch() {
    batchLock.lock()
    batchTimer?.cancel()
    batchTimer = nil
    pendingPackets.removeAll()
    pendingAttemptId = nil
    batchLock.unlock()
  }

  private func enqueue(_ attemptId: String, _ packets: [WitPacket]) {
    guard !packets.isEmpty else { return }
    var needsSchedule = false
    batchLock.lock()
    if pendingAttemptId != attemptId {
      pendingPackets.removeAll()
      pendingAttemptId = attemptId
    }
    pendingPackets.append(contentsOf: packets)
    if batchTimer == nil { needsSchedule = true }
    batchLock.unlock()
    if needsSchedule { scheduleBatchFlush() }
  }

  private func scheduleBatchFlush() {
    let t = DispatchSource.makeTimerSource(queue: q)
    t.schedule(deadline: .now() + kBatchIntervalSec)
    t.setEventHandler { [weak self] in self?.flushBatch() }
    batchLock.lock()
    batchTimer = t
    batchLock.unlock()
    t.resume()
  }

  private func flushBatch() {
    batchLock.lock()
    guard !pendingPackets.isEmpty else { batchTimer = nil; batchLock.unlock(); return }
    let batch = pendingPackets
    let attemptId = pendingAttemptId
    pendingPackets.removeAll()
    batchTimer = nil
    batchLock.unlock()

    let merged = mergeLiveData(batch)
    stateLock.lock()
    state.liveData = merged
    state.packetCount += batch.count
    state.error = nil
    let total = state.packetCount
    stateLock.unlock()

    onDataBatch?([
      "attemptId": attemptId,
      "packets": batch.map { $0.toDict() },
      "packetCountDelta": batch.count,
      "packetCountTotal": total,
      "liveData": merged.toDict(),
      "receivedAt": nowMs(),
    ])

    batchLock.lock()
    let hasMore = !pendingPackets.isEmpty && batchTimer == nil
    batchLock.unlock()
    if hasMore { scheduleBatchFlush() }
  }

  private func mergeLiveData(_ packets: [WitPacket]) -> LiveData {
    var live = snapshot().liveData
    for p in packets {
      switch p {
      case let .motion(ts, a, g, ang):
        live.accel = a; live.gyro = g; live.angle = ang; live.updatedAt = ts
      case let .magnetic(ts, m):
        live.magnetic = m; live.updatedAt = ts
      case let .battery(ts, v, pct):
        live.batteryVoltage = v; live.batteryPercent = pct; live.updatedAt = ts
      }
    }
    return live
  }

  // MARK: Scan

  func startScan(options: [String: Any?]?) -> Bool {
    q.sync { () -> Bool in
      autoConnect = options?["autoConnect"] as? Bool ?? true
      namePrefix  = options?["namePrefix"]  as? String ?? kDevicePrefix
      let timeoutMs = options?["timeoutMs"] as? Double ?? kScanTimeoutMs

      stopScanOnQueue()
      discoveryUpdatedAt.removeAll()
      mutate { s in
        s.isScanning = true; s.error = nil; s.scanError = nil; s.discoveredDevices = []
      }

      let manager = ensureCentral()
      switch manager.state {
      case .poweredOn:    beginScan()
      case .poweredOff:   failScan("bluetoothOff"); return false
      case .unauthorized: failScan("accessDenied"); return false
      case .unsupported:  failScan("unsupported"); return false
      default:            break // centralManagerDidUpdateState starts the scan once powered on.
      }

      let t = DispatchSource.makeTimerSource(queue: q)
      t.schedule(deadline: .now() + timeoutMs / 1000)
      t.setEventHandler { [weak self] in self?.stopScanOnQueue() }
      scanTimer = t
      t.resume()
      return true
    }
  }

  private func beginScan() {
    central?.scanForPeripherals(
      withServices: nil,
      options: [CBCentralManagerScanOptionAllowDuplicatesKey: true]
    )
  }

  func stopScan() {
    q.sync { stopScanOnQueue() }
  }

  private func stopScanOnQueue() {
    scanTimer?.cancel(); scanTimer = nil
    if central?.state == .poweredOn { central?.stopScan() }
    mutate { $0.isScanning = false }
  }

  // MARK: Connect / Disconnect

  func connect(deviceId: String, options: [String: Any]?) -> [String: Any?] {
    q.sync { connectOnQueue(deviceId: deviceId, options: options) }
  }

  private func connectOnQueue(deviceId: String, options: [String: Any]?) -> [String: Any?] {
    let requestedAttemptId = options?["attemptId"] as? String
    let current = snapshot()
    if requestedAttemptId == nil,
       let linked = current.connectedDevice,
       linked.id == deviceId,
       current.isConnected {
      return linked.toDict()
    }

    stopScanOnQueue()
    disconnectOnQueue()

    attemptCounter += 1
    let next = LinkTarget(
      attemptId: requestedAttemptId ?? "native-\(attemptCounter)",
      deviceId: deviceId,
      rearm: options?["rearm"] as? Bool ?? false
    )
    target = next
    openLink(next)
    let fallback = DeviceInfo(id: deviceId, name: deviceId, localName: nil, rssi: nil)
    return (snapshot().connectedDevice ?? fallback).toDict()
  }

  private func openLink(_ next: LinkTarget) {
    let manager = ensureCentral()
    switch manager.state {
    case .poweredOn:
      break
    case .poweredOff:
      endLink(next, reason: "bluetoothOff", code: "bluetoothOff")
      return
    case .unauthorized:
      endLink(next, reason: "failed", code: "accessDenied")
      return
    case .unsupported:
      endLink(next, reason: "failed", code: "unsupported")
      return
    default:
      // Unknown or resetting: CoreBluetooth ignores commands now. centralManagerDidUpdateState
      // opens the link once the manager is powered on.
      setConnecting(next, name: nil)
      return
    }

    let known = discoveredMap[next.deviceId] ?? UUID(uuidString: next.deviceId).flatMap {
      manager.retrievePeripherals(withIdentifiers: [$0]).first
    }
    guard let p = known else {
      endLink(next, reason: "failed", code: "deviceNotFound")
      return
    }

    discoveredMap[next.deviceId] = p
    peripheral = p
    p.delegate = self
    streaming = false
    setConnecting(next, name: p.name)
    manager.connect(p, options: nil)
  }

  private func setConnecting(_ next: LinkTarget, name: String?) {
    let info = DeviceInfo(
      id: next.deviceId,
      name: name ?? next.deviceId,
      localName: name,
      rssi: nil
    )
    let link = LinkInfo(
      attemptId: next.attemptId,
      deviceId: next.deviceId,
      phase: kPhaseConnecting,
      end: nil
    )
    mutate { s in
      s.link = link; s.connectedDevice = info
      s.liveData = LiveData(); s.packetCount = 0; s.error = nil
    }
    onLinkChanged?(link.toDict())
  }

  private func setPhase(_ phase: String) {
    guard let current = target else { return }
    let link = LinkInfo(
      attemptId: current.attemptId,
      deviceId: current.deviceId,
      phase: phase,
      end: nil
    )
    mutate { s in s.link = link; s.error = nil }
    onLinkChanged?(link.toDict())
  }

  private func endLink(_ ended: LinkTarget, reason: String, code: String, detail: String? = nil) {
    clearBatch()
    stopPoll()
    let link = LinkInfo(
      attemptId: ended.attemptId,
      deviceId: ended.deviceId,
      phase: nil,
      end: LinkEnd(reason: reason, code: code, detail: detail)
    )
    mutate { s in
      s.link = link; s.connectedDevice = nil
      s.liveData = LiveData(); s.packetCount = 0
      s.error = reason == "requested" ? nil : "Bluetooth link ended: \(code)"
    }
    onLinkChanged?(link.toDict())
  }

  private func closePeripheral() {
    if let p = peripheral, central?.state == .poweredOn {
      central?.cancelPeripheralConnection(p)
    }
    peripheral = nil; writeChar = nil; readChar = nil
    streaming = false
  }

  private func linkDropped(reason: String, code: String, detail: String?, canRearm: Bool = true) {
    guard let current = target else { return }
    closePeripheral()
    endLink(current, reason: reason, code: code, detail: detail)

    if canRearm && current.rearm {
      scheduleRearm(current, after: reason == "lost" ? kRearmAfterLossSec : kRearmAfterFailureSec)
    }
  }

  private func scheduleRearm(_ next: LinkTarget, after delay: TimeInterval) {
    rearmGeneration += 1
    let generation = rearmGeneration
    q.asyncAfter(deadline: .now() + delay) { [weak self] in
      guard let self,
            generation == self.rearmGeneration,
            self.target?.attemptId == next.attemptId,
            self.peripheral == nil
      else { return }
      self.openLink(next)
    }
  }

  func disconnect() {
    q.sync { disconnectOnQueue() }
  }

  private func disconnectOnQueue() {
    rearmGeneration += 1
    let ended = target
    target = nil
    closePeripheral()
    clearBatch()
    stopPoll()
    if let ended {
      endLink(ended, reason: "requested", code: "linkLost")
    }
  }

  // MARK: Poll timer
  // Alternates between magnetic-field and battery register reads every 500 ms,
  // matching the Android thread that does the same two requests in sequence.

  private func startPoll() {
    stopPoll()
    pollTick = 0
    let t = DispatchSource.makeTimerSource(queue: q)
    t.schedule(deadline: .now() + kPollIntervalSec, repeating: kPollIntervalSec)
    t.setEventHandler { [weak self] in
      guard let self = self else { return }
      let bytes: [UInt8] = self.pollTick % 2 == 0
        ? [0xFF, 0xAA, 0x27, 0x3A, 0x00]  // magnetic field
        : [0xFF, 0xAA, 0x27, 0x64, 0x00]  // battery
      self.write(bytes: bytes)
      self.pollTick += 1
    }
    pollTimer = t
    t.resume()
  }

  private func stopPoll() {
    pollTimer?.cancel(); pollTimer = nil
  }

  // MARK: Commands

  func sendCommand(bytes: [UInt8], save: Bool) {
    q.async {
      self.write(bytes: bytes)
      if save {
        self.q.asyncAfter(deadline: .now() + kSaveCommandDelaySec) { [weak self] in
          self?.write(bytes: [0xFF, 0xAA, 0x00, 0x00, 0x00])
        }
      }
    }
  }

  private func write(bytes: [UInt8]) {
    guard let p = peripheral, let c = writeChar, p.state == .connected else { return }
    p.writeValue(Data(bytes), for: c, type: .withoutResponse)
  }

  // MARK: Incoming data

  private func handleData(_ data: Data) {
    guard let attemptId = target?.attemptId else { return }
    let bytes = [UInt8](data)
    let arrivalMs = nowMs()
    var chunks: [[UInt8]] = []
    var offset = 0
    while offset + 20 <= bytes.count {
      if bytes[offset] == 0x55 {
        chunks.append(Array(bytes[offset ..< offset + 20]))
        offset += 20
      } else {
        offset += 1
      }
    }
    let n = chunks.count
    var parsed: [WitPacket] = []
    for (i, chunk) in chunks.enumerated() {
      // Spread timestamps backwards so every chunk in one notification gets
      // a distinct monotonically-increasing timestamp (10 ms apart at 100 Hz).
      let ts = arrivalMs - Int64(n - 1 - i) * 10
      if let pkt = parsePacket(chunk, ts: ts) { parsed.append(pkt) }
    }

    let hasMotion = parsed.contains {
      if case .motion = $0 { return true }
      return false
    }
    if hasMotion && !streaming {
      streaming = true
      setPhase(kPhaseStreaming)
    }

    enqueue(attemptId, parsed)
  }

  // MARK: Destroy

  func destroy() {
    q.sync {
      stopScanOnQueue()
      disconnectOnQueue()
    }
  }
}

// MARK: - CBCentralManagerDelegate

extension WitMotionBleManager: CBCentralManagerDelegate {
  func centralManagerDidUpdateState(_ central: CBCentralManager) {
    let name: String
    switch central.state {
    case .poweredOn:    name = "poweredOn"
    case .poweredOff:   name = "poweredOff"
    case .unauthorized: name = "unauthorized"
    case .unsupported:  name = "unsupported"
    case .resetting:    name = "resetting"
    default:            name = "unknown"
    }
    mutate { $0.bleState = name }

    let authorization = Self.authorizationName()
    if authorization != "notDetermined" {
      let handlers = authorizationHandlers
      authorizationHandlers = []
      handlers.forEach { $0(authorization) }
    }

    switch central.state {
    case .poweredOn:
      if snapshot().isScanning { beginScan() }
      if let current = target,
         peripheral == nil,
         current.rearm || snapshot().link?.phase == kPhaseConnecting {
        openLink(current)
      }
    case .poweredOff, .resetting:
      adapterLost(reason: "bluetoothOff", code: "bluetoothOff")
    case .unauthorized:
      adapterLost(reason: "failed", code: "accessDenied")
    case .unsupported:
      adapterLost(reason: "failed", code: "unsupported")
    default:
      break
    }
  }

  private func adapterLost(reason: String, code: String) {
    if snapshot().isScanning {
      stopScanOnQueue()
      failScan(code)
    }
    rearmGeneration += 1
    // Peripherals are invalid once the adapter goes down; openLink retrieves a fresh one.
    discoveredMap.removeAll()
    peripheral = nil; writeChar = nil; readChar = nil
    streaming = false
    if let current = target, snapshot().link?.phase != nil {
      endLink(current, reason: reason, code: code)
    }
  }

  func centralManager(
    _ central: CBCentralManager,
    didDiscover peripheral: CBPeripheral,
    advertisementData: [String: Any],
    rssi RSSI: NSNumber
  ) {
    let name  = peripheral.name ?? ""
    let local = advertisementData[CBAdvertisementDataLocalNameKey] as? String ?? name
    guard name.hasPrefix(namePrefix) || local.hasPrefix(namePrefix) else { return }

    let id = peripheral.identifier.uuidString
    discoveredMap[id] = peripheral

    let now = nowMs()
    let updatedAt = discoveryUpdatedAt[id]
    if let updatedAt, now - updatedAt < kDiscoveryUpdateIntervalMs { return }
    discoveryUpdatedAt[id] = now

    let displayName = name.isEmpty ? (local.isEmpty ? id : local) : name
    let info = DeviceInfo(
      id: id,
      name: displayName,
      localName: local.isEmpty ? nil : local,
      rssi: RSSI.intValue == kRssiUnavailable ? nil : RSSI.intValue,
      lastSeenAt: now
    )
    mutate { s in
      if let index = s.discoveredDevices.firstIndex(where: { $0.id == id }) {
        s.discoveredDevices[index] = info
      } else {
        s.discoveredDevices.append(info)
      }
    }

    guard updatedAt == nil else { return }
    onDeviceFound?(info.toDict())

    if autoConnect && target == nil {
      _ = connectOnQueue(deviceId: id, options: nil)
    }
  }

  func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
    guard peripheral.identifier == self.peripheral?.identifier else { return }
    setPhase(kPhaseLinkUp)
    peripheral.discoverServices([CBUUID(string: kServiceUUID)])
  }

  func centralManager(
    _ central: CBCentralManager,
    didFailToConnect peripheral: CBPeripheral,
    error: Error?
  ) {
    guard peripheral.identifier == self.peripheral?.identifier else { return }
    linkDropped(reason: "failed", code: "connectFailed", detail: error?.localizedDescription)
  }

  func centralManager(
    _ central: CBCentralManager,
    didDisconnectPeripheral peripheral: CBPeripheral,
    error: Error?
  ) {
    guard peripheral.identifier == self.peripheral?.identifier else { return }
    // A nil error is our own cancel. While a new attempt is connecting, it belongs to the last one.
    if error == nil && snapshot().link?.phase == kPhaseConnecting { return }

    let wasLinked = snapshot().isConnected
    var code = "connectFailed"
    if wasLinked {
      let turnedOff = (error as? CBError)?.code == .peripheralDisconnected
      code = turnedOff ? "turnedOff" : "linkLost"
    }
    linkDropped(reason: wasLinked ? "lost" : "failed", code: code, detail: error?.localizedDescription)
  }
}

// MARK: - CBPeripheralDelegate

extension WitMotionBleManager: CBPeripheralDelegate {
  func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
    guard peripheral.identifier == self.peripheral?.identifier else { return }
    if let e = error {
      linkDropped(reason: "failed", code: "connectFailed", detail: e.localizedDescription)
      return
    }
    guard let svc = peripheral.services?.first(where: {
      $0.uuid.uuidString.uppercased() == kServiceUUID
    }) else {
      linkDropped(reason: "failed", code: "serviceNotFound", detail: nil, canRearm: false)
      return
    }
    peripheral.discoverCharacteristics(nil, for: svc)
  }

  func peripheral(
    _ peripheral: CBPeripheral,
    didDiscoverCharacteristicsFor service: CBService,
    error: Error?
  ) {
    guard peripheral.identifier == self.peripheral?.identifier else { return }
    if let e = error {
      linkDropped(reason: "failed", code: "connectFailed", detail: e.localizedDescription)
      return
    }
    for c in service.characteristics ?? [] {
      switch c.uuid.uuidString.uppercased() {
      case kReadUUID:  readChar = c
      case kWriteUUID: writeChar = c
      default: break
      }
    }
    guard let read = readChar, writeChar != nil else {
      linkDropped(reason: "failed", code: "serviceNotFound", detail: nil, canRearm: false)
      return
    }
    // iOS manages the CCCD automatically — no manual descriptor write needed.
    peripheral.setNotifyValue(true, for: read)
  }

  func peripheral(
    _ peripheral: CBPeripheral,
    didUpdateValueFor characteristic: CBCharacteristic,
    error: Error?
  ) {
    guard peripheral.identifier == self.peripheral?.identifier,
          error == nil,
          characteristic.uuid.uuidString.uppercased() == kReadUUID,
          let data = characteristic.value else { return }
    handleData(data)
  }

  func peripheral(
    _ peripheral: CBPeripheral,
    didUpdateNotificationStateFor characteristic: CBCharacteristic,
    error: Error?
  ) {
    guard peripheral.identifier == self.peripheral?.identifier,
          characteristic.uuid.uuidString.uppercased() == kReadUUID else { return }
    if let e = error {
      linkDropped(reason: "failed", code: "notifyFailed", detail: e.localizedDescription)
      return
    }
    guard characteristic.isNotifying else { return }
    if !streaming { setPhase(kPhaseNotifying) }
    startPoll()
  }
}

// MARK: - Expo Module

public class WitMotionBleModule: Module {
  private var bleManager: WitMotionBleManager?
  private let managerLock = NSLock()

  /// Expo creates every module at launch, but the sensors are a rarely used feature: the manager
  /// is built on the first scan, connect or permission request, not in `OnCreate`. Stopping,
  /// disconnecting, commands and `getState` never build it. See AGENTS.md.
  private func manager() -> WitMotionBleManager {
    managerLock.lock()
    defer { managerLock.unlock() }

    if let mgr = bleManager {
      return mgr
    }

    let mgr = WitMotionBleManager()
    mgr.onStateChanged = { [weak self] p in self?.sendEvent("onStateChanged", p) }
    mgr.onDataBatch    = { [weak self] p in self?.sendEvent("onDataBatch", p) }
    mgr.onDeviceFound  = { [weak self] p in self?.sendEvent("onDeviceFound", p) }
    mgr.onLinkChanged  = { [weak self] p in self?.sendEvent("onLinkChanged", p) }
    mgr.onError        = { [weak self] p in self?.sendEvent("onError", p) }
    bleManager = mgr
    return mgr
  }

  public func definition() -> ModuleDefinition {
    Name("WitMotionBle")

    Events("onStateChanged", "onDataBatch", "onDeviceFound", "onLinkChanged", "onError")

    OnDestroy {
      self.managerLock.lock()
      let mgr = self.bleManager
      self.bleManager = nil
      self.managerLock.unlock()

      guard let mgr else {
        return
      }

      // Detach first: the cleanup updates state, and an event sent while the JS runtime is
      // being torn down has nowhere to go (on Android the same send crashed the app).
      mgr.onStateChanged = nil
      mgr.onDataBatch = nil
      mgr.onDeviceFound = nil
      mgr.onLinkChanged = nil
      mgr.onError = nil
      mgr.destroy()
    }

    Function("requestPermissions") {
      // BLE permission on iOS is granted implicitly via the system prompt that
      // CBCentralManager shows on first init.  No runtime request is needed here.
      return true
    }

    Function("authorization") { () -> String in
      return WitMotionBleManager.authorizationName()
    }

    AsyncFunction("requestAuthorization") { (promise: Promise) in
      self.manager().requestAuthorization { promise.resolve($0) }
    }

    Function("watchAdapter") { () -> String in
      guard WitMotionBleManager.authorizationName() == "allowedAlways" else {
        return "unknown"
      }
      return self.manager().watchAdapter()
    }

    AsyncFunction("startScan") { (options: [String: Any?]?) -> Bool in
      return self.manager().startScan(options: options)
    }

    Function("stopScan") {
      self.bleManager?.stopScan()
    }

    AsyncFunction("connect") { (deviceId: String, options: [String: Any]?) -> [String: Any?] in
      return self.manager().connect(deviceId: deviceId, options: options)
    }

    AsyncFunction("disconnect") {
      self.bleManager?.disconnect()
      return true
    }

    Function("reset") {
      self.bleManager?.sendCommand(bytes: [0xFF, 0xAA, 0x00, 0x01, 0x00], save: false)
    }

    Function("setOutputRate") { (value: Int) in
      let code: UInt8
      switch value {
      case 1:   code = 3
      case 5:   code = 5
      case 10:  code = 6
      case 50:  code = 8
      case 100: code = 9
      case 200: code = 11
      default: return
      }
      self.bleManager?.sendCommand(bytes: [0xFF, 0xAA, 0x03, code, 0x00], save: true)
    }

    Function("setBandwidth") { (value: Int) in
      let code: UInt8
      switch value {
      case 5:   code = 7
      case 10:  code = 6
      case 20:  code = 5
      case 42:  code = 4
      case 98:  code = 3
      case 188: code = 2
      default: return
      }
      self.bleManager?.sendCommand(bytes: [0xFF, 0xAA, 0x1F, code, 0x00], save: true)
    }

    Function("setAngleZero") {
      self.bleManager?.sendCommand(bytes: [0xFF, 0xAA, 0x01, 0x08, 0x00], save: false)
    }

    Function("startMagCalibration") {
      self.bleManager?.sendCommand(bytes: [0xFF, 0xAA, 0x01, 0x07, 0x00], save: false)
    }

    Function("stopMagCalibration") {
      self.bleManager?.sendCommand(bytes: [0xFF, 0xAA, 0x01, 0x00, 0x00], save: true)
    }

    Function("requestMagneticField") {
      self.bleManager?.sendCommand(bytes: [0xFF, 0xAA, 0x27, 0x3A, 0x00], save: false)
    }

    Function("requestBattery") {
      self.bleManager?.sendCommand(bytes: [0xFF, 0xAA, 0x27, 0x64, 0x00], save: false)
    }

    Function("sendRawCommand") { (bytes: [Int], persist: Bool?) in
      let ubytes = bytes.map { UInt8($0 & 0xFF) }
      self.bleManager?.sendCommand(bytes: ubytes, save: persist ?? false)
    }

    AsyncFunction("getState") { () -> [String: Any?] in
      return self.bleManager?.getStateDict() ?? [:]
    }
  }
}
