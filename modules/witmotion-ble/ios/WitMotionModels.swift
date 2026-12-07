import Foundation

let kPhaseConnecting = "connecting"
let kPhaseLinkUp = "linkUp"
let kPhaseNotifying = "notifying"
let kPhaseStreaming = "streaming"
let kLinkedPhases: Set<String> = [kPhaseLinkUp, kPhaseNotifying, kPhaseStreaming]

// MARK: - Data models

struct DeviceInfo {
  let id: String
  let name: String
  let localName: String?
  let rssi: Int?
  var lastSeenAt: Int64?

  func toDict() -> [String: Any?] {
    ["id": id, "name": name, "localName": localName, "rssi": rssi, "lastSeenAt": lastSeenAt]
  }
}

struct LinkEnd {
  let reason: String
  let code: String
  let detail: String?

  func toDict() -> [String: Any?] {
    ["reason": reason, "code": code, "detail": detail]
  }
}

struct LinkInfo {
  let attemptId: String
  let deviceId: String
  let phase: String?
  let end: LinkEnd?

  func toDict() -> [String: Any?] {
    ["attemptId": attemptId, "deviceId": deviceId, "phase": phase, "end": end?.toDict()]
  }
}

struct ScanError {
  let code: String
  let detail: String?

  func toDict() -> [String: Any?] {
    ["code": code, "detail": detail]
  }
}

struct LinkTarget {
  let attemptId: String
  let deviceId: String
  let rearm: Bool
}

struct Vec3 {
  let x: Double
  let y: Double
  let z: Double

  func toDict() -> [String: Any] {
    ["x": x, "y": y, "z": z]
  }
}

struct LiveData {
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

struct BleState {
  var bleState: String = "unknown"
  var isScanning: Bool = false
  var connectedDevice: DeviceInfo?
  var discoveredDevices: [DeviceInfo] = []
  var liveData: LiveData = LiveData()
  var packetCount: Int = 0
  var scanError: ScanError?
  var link: LinkInfo?

  var isConnected: Bool {
    guard let phase = link?.phase else { return false }
    return kLinkedPhases.contains(phase)
  }

  func toDict() -> [String: Any?] {
    [
      "bleState": bleState,
      "isScanning": isScanning,
      "discoveredDevices": discoveredDevices.map { $0.toDict() },
      "liveData": liveData.toDict(),
      "packetCount": packetCount,
      "scanError": scanError?.toDict(),
      "link": link?.toDict(),
    ]
  }
}

enum WitPacket {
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

func readInt16LE(_ bytes: [UInt8], at offset: Int) -> Int16 {
  let lo = UInt16(bytes[offset])
  let hi = UInt16(bytes[offset + 1])
  return Int16(bitPattern: (hi << 8) | lo)
}

func scaled(_ v: Int16, by factor: Double) -> Double {
  Double(v) / 32768.0 * factor
}

func batteryPct(fromVoltage v: Double) -> Double {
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

func parsePacket(_ bytes: [UInt8], ts: Int64) -> WitPacket? {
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
