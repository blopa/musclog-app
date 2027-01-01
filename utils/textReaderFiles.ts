export type TextReaderFiles = {
  detection: string;
  recognition: string;
  classifier: string;
  dictionary: string;
};

export type DetectorSettings = {
  detectionThreshold: number;
  detectionBoxThreshold: number;
  detectionUnclipRatiop: number;
};

const isCyrillicFile = (name: string) => name.startsWith('eslav_');

export const needsCyrillicReader = (language = ''): boolean => language.startsWith('ru');

export function textReaderFiles(
  names: readonly string[],
  language?: string
): TextReaderFiles | null {
  const find = (pattern: RegExp, cyrillic = false) =>
    names.find((name) => pattern.test(name) && isCyrillicFile(name) === cyrillic);
  const readerFor = (cyrillic: boolean) => {
    const recognition = find(/_rec_.*\.onnx$/, cyrillic);
    const dictionary = find(/\.txt$/, cyrillic);

    return recognition && dictionary ? { recognition, dictionary } : null;
  };

  const detection = find(/_det_.*\.onnx$/);
  const classifier = find(/_cls_.*\.onnx$/);
  const reader = (needsCyrillicReader(language) ? readerFor(true) : null) ?? readerFor(false);

  return detection && classifier && reader ? { detection, classifier, ...reader } : null;
}

// Each detector is published with the thresholds it was trained for.
export function detectorSettings(detection: string): DetectorSettings {
  return detection.includes('PP-OCRv6')
    ? { detectionThreshold: 0.2, detectionBoxThreshold: 0.45, detectionUnclipRatiop: 1.4 }
    : { detectionThreshold: 0.3, detectionBoxThreshold: 0.5, detectionUnclipRatiop: 1.6 };
}
