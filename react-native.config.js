module.exports = {
  dependencies: {
    // Keep rn-mlkit-ocr Android-only. iOS uses a stub/Guten-based path instead,
    // and linking the iOS pod conflicts with the barcode ML Kit version.
    'rn-mlkit-ocr': {
      platforms: {
        ios: null,
      },
    },
    // Not linked on Android: its bridge reads on the JS thread. modules/ppocr compiles its C++
    // there instead. iOS keeps native linking.
    '@gutenye/ocr-react-native': {
      platforms: {
        android: null,
      },
    },
  },
};
