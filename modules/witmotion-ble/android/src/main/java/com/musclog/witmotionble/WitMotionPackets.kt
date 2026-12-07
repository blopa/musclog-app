package com.musclog.witmotionble

internal sealed class WitPacket {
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

internal fun ByteArray.readShortLE(offset: Int): Short {
  val low = this[offset].toInt() and 0xff
  val high = this[offset + 1].toInt() and 0xff
  return ((high shl 8) or low).toShort()
}

internal fun Short.toSignedDouble(scale: Double): Double = toInt() / 32768.0 * scale

internal fun batteryPercentFromVoltage(v: Double): Double {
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

internal fun parsePacket(bytes: ByteArray, timestamp: Long = System.currentTimeMillis()): WitPacket? {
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

internal fun LiveData.merging(packets: List<WitPacket>): LiveData =
  packets.fold(this) { live, packet ->
    when (packet) {
      is WitPacket.Motion -> live.copy(
        accel = packet.accel,
        gyro = packet.gyro,
        angle = packet.angle,
        updatedAt = packet.timestamp
      )

      is WitPacket.Magnetic -> live.copy(
        magnetic = packet.magnetic,
        updatedAt = packet.timestamp
      )

      is WitPacket.Battery -> live.copy(
        batteryVoltage = packet.voltage,
        batteryPercent = packet.percent,
        updatedAt = packet.timestamp
      )
    }
  }

internal object WitCommands {
  private fun command(register: Int, value: Int): ByteArray =
    byteArrayOf(0xff.toByte(), 0xaa.toByte(), register.toByte(), value.toByte(), 0x00)

  val RESET = command(0x00, 0x01)
  val ANGLE_ZERO = command(0x01, 0x08)
  val START_MAG_CALIBRATION = command(0x01, 0x07)
  val STOP_MAG_CALIBRATION = command(0x01, 0x00)
  val REQUEST_MAGNETIC_FIELD = command(0x27, 0x3a)
  val REQUEST_BATTERY = command(0x27, 0x64)

  fun outputRate(hz: Int): ByteArray? {
    val code = when (hz) {
      1 -> 3
      5 -> 5
      10 -> 6
      50 -> 8
      100 -> 9
      200 -> 11
      else -> return null
    }
    return command(0x03, code)
  }

  fun bandwidth(hz: Int): ByteArray? {
    val code = when (hz) {
      5 -> 7
      10 -> 6
      20 -> 5
      42 -> 4
      98 -> 3
      188 -> 2
      else -> return null
    }
    return command(0x1f, code)
  }
}
