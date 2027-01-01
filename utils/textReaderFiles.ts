export type TextReaderFiles = {
  detection: string;
  recognition: string;
  classifier: string;
  dictionary: string;
};

export function textReaderFiles(names: readonly string[]): TextReaderFiles | null {
  const find = (pattern: RegExp) => names.find((name) => pattern.test(name));
  const detection = find(/_det_.*\.onnx$/);
  const recognition = find(/_rec_.*\.onnx$/);
  const classifier = find(/_cls_.*\.onnx$/);
  const dictionary = find(/\.txt$/);

  return detection && recognition && classifier && dictionary
    ? { detection, recognition, classifier, dictionary }
    : null;
}
