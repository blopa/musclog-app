#include <jni.h>

#include <any>
#include <cmath>
#include <exception>
#include <memory>
#include <string>
#include <unordered_map>

#include "native-ocr.h"

namespace {

std::unique_ptr<NativeOcr> reader;

std::string toString(JNIEnv *env, jstring value) {
  const char *chars = env->GetStringUTFChars(value, nullptr);
  std::string result(chars);
  env->ReleaseStringUTFChars(value, chars);
  return result;
}

void raise(JNIEnv *env, const char *message) {
  env->ThrowNew(env->FindClass("java/lang/RuntimeException"), message);
}

}  // namespace

extern "C" JNIEXPORT void JNICALL Java_com_musclog_ppocr_PpOcrNative_load(
    JNIEnv *env, jobject, jstring detection, jstring recognition, jstring classifier, jstring dictionary,
    jdouble threshold, jdouble boxThreshold, jdouble unclipRatio) {
  try {
    std::unordered_map<std::string, std::any> models {
        {"detectionModelPath", toString(env, detection)},
        {"recognitionModelPath", toString(env, recognition)},
        {"classifierModelPath", toString(env, classifier)},
        {"dictionaryPath", toString(env, dictionary)}};
    std::unordered_map<std::string, std::any> options {{"models", models},
                                                       {"detectionThreshold", static_cast<double>(threshold)},
                                                       {"detectionBoxThreshold", static_cast<double>(boxThreshold)},
                                                       {"detectionUnclipRatiop", static_cast<double>(unclipRatio)}};
    reader.reset();
    // The options parser creates a debug folder even when nothing is written to it.
    reader = std::make_unique<NativeOcr>(options, "", ".");
  } catch (const std::exception &error) {
    raise(env, error.what());
  }
}

// One "score\tleft\ttop\twidth\theight\ttext\n" row per line, as UTF-8 bytes: JNI strings only
// take the modified encoding, which rejects characters outside the basic plane.
extern "C" JNIEXPORT jbyteArray JNICALL Java_com_musclog_ppocr_PpOcrNative_detect(JNIEnv *env, jobject,
                                                                                jstring imagePath) {
  try {
    if (!reader) {
      raise(env, "The text reader is not loaded");
      return nullptr;
    }
    auto path = toString(env, imagePath);
    std::string rows;
    for (const auto &line : reader->detect(path)) {
      rows += std::to_string(std::isfinite(line.score) ? line.score : 0.0f) + '\t' + std::to_string(line.frame.left) +
              '\t' + std::to_string(line.frame.top) + '\t' + std::to_string(line.frame.width) + '\t' +
              std::to_string(line.frame.height) + '\t' + line.text + '\n';
    }
    auto result = env->NewByteArray(static_cast<jsize>(rows.size()));
    env->SetByteArrayRegion(result, 0, static_cast<jsize>(rows.size()), reinterpret_cast<const jbyte *>(rows.data()));
    return result;
  } catch (const std::exception &error) {
    raise(env, error.what());
    return nullptr;
  }
}

extern "C" JNIEXPORT void JNICALL Java_com_musclog_ppocr_PpOcrNative_unload(JNIEnv *, jobject) { reader.reset(); }
