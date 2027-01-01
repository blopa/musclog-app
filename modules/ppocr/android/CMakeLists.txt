cmake_minimum_required(VERSION 3.22)
project(musclog-ppocr CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(OpenCV_DIR "${OPENCV_ROOT}/sdk/native/jni")
find_package(OpenCV REQUIRED core imgproc highgui)

file(GLOB PIPELINE "${PIPELINE_DIR}/*.cpp")
add_library(musclog-ppocr SHARED src/main/cpp/ppocr_jni.cpp ${PIPELINE})
target_include_directories(musclog-ppocr PRIVATE
  ${PIPELINE_DIR}
  ${ORT_ROOT}/headers
  ${OpenCV_INCLUDE_DIRS}
)

add_library(onnxruntime SHARED IMPORTED)
set_target_properties(onnxruntime PROPERTIES
  IMPORTED_LOCATION "${ORT_ROOT}/jni/${ANDROID_ABI}/libonnxruntime.so"
)

target_link_libraries(musclog-ppocr ${OpenCV_LIBS} onnxruntime)
target_link_options(musclog-ppocr PRIVATE
  -Wl,-z,max-page-size=16384
  -Wl,--gc-sections
  -Wl,--exclude-libs,ALL
)
