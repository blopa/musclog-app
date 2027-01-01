import Ocr from '@gutenye/ocr-react-native';

import { createDownloadedReader } from '@/services/downloadedTextReader';

type Reader = Awaited<ReturnType<typeof Ocr.create>>;

let reader: Reader | null = null;

export const recognizeText = createDownloadedReader({
  load: async (options) => {
    // The library's types name these keys differently from what its native code requires.
    reader = await Ocr.create(options as unknown as Parameters<typeof Ocr.create>[0]);
  },
  detect: async (path) => {
    if (!reader) {
      throw new Error('The text reader is not loaded');
    }

    return reader.detect(path);
  },
  unload: async () => {
    reader = null;
  },
});
