package com.musclog.ppocr

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel

class ReaderModels : Record {
  @Field val detectionModelPath: String = ""
  @Field val recognitionModelPath: String = ""
  @Field val classifierModelPath: String = ""
  @Field val dictionaryPath: String = ""
}

class ReaderOptions : Record {
  @Field val models: ReaderModels = ReaderModels()
  @Field val detectionThreshold: Double = 0.0
  @Field val detectionBoxThreshold: Double = 0.0
  @Field val detectionUnclipRatiop: Double = 0.0
}

private object PpOcrNative {
  init {
    System.loadLibrary("musclog-ppocr")
  }

  external fun load(
    detection: String,
    recognition: String,
    classifier: String,
    dictionary: String,
    threshold: Double,
    boxThreshold: Double,
    unclipRatio: Double
  )

  external fun detect(imagePath: String): ByteArray

  external fun unload()
}

class PpOcrModule : Module() {
  // One thread of its own: the native reader is not thread safe, and a read takes seconds, which
  // would stall every other module on Expo's shared queue.
  @OptIn(ExperimentalCoroutinesApi::class)
  private val readerQueue = CoroutineScope(SupervisorJob() + Dispatchers.Default.limitedParallelism(1))

  override fun definition() = ModuleDefinition {
    Name("PpOcr")

    AsyncFunction("load") { options: ReaderOptions ->
      PpOcrNative.load(
        options.models.detectionModelPath,
        options.models.recognitionModelPath,
        options.models.classifierModelPath,
        options.models.dictionaryPath,
        options.detectionThreshold,
        options.detectionBoxThreshold,
        options.detectionUnclipRatiop
      )
    }.runOnQueue(readerQueue)

    AsyncFunction("detect") { imagePath: String ->
      upright(imagePath) { parseLines(PpOcrNative.detect(it)) }
    }.runOnQueue(readerQueue)

    AsyncFunction("unload") {
      PpOcrNative.unload()
    }.runOnQueue(readerQueue)

    OnDestroy {
      readerQueue.cancel()
    }
  }

  private fun parseLines(rows: ByteArray): List<Map<String, Any>> =
    String(rows, Charsets.UTF_8)
      .split('\n')
      .filter { it.isNotEmpty() }
      .map { row ->
        val fields = row.split('\t', limit = 6)
        mapOf(
          "text" to fields[5],
          "score" to fields[0].toDouble(),
          "frame" to mapOf(
            "left" to fields[1].toInt(),
            "top" to fields[2].toInt(),
            "width" to fields[3].toInt(),
            "height" to fields[4].toInt()
          )
        )
      }

  // The reader ignores the EXIF rotation a camera writes, so a turned photo is turned back first.
  private fun <T> upright(path: String, read: (String) -> T): T {
    val degrees = when (
      ExifInterface(path).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    ) {
      ExifInterface.ORIENTATION_ROTATE_90 -> 90f
      ExifInterface.ORIENTATION_ROTATE_180 -> 180f
      ExifInterface.ORIENTATION_ROTATE_270 -> 270f
      else -> return read(path)
    }

    val source = BitmapFactory.decodeFile(path) ?: return read(path)
    val turned = Bitmap.createBitmap(
      source, 0, 0, source.width, source.height, Matrix().apply { postRotate(degrees) }, true
    )
    val copy = File.createTempFile("ppocr", ".jpg", appContext.reactContext?.cacheDir)

    return try {
      copy.outputStream().use { turned.compress(Bitmap.CompressFormat.JPEG, 95, it) }
      read(copy.absolutePath)
    } finally {
      copy.delete()
    }
  }
}
