import Ocr from '@gutenye/ocr-react-native';
import * as FileSystem from 'expo-file-system/legacy';

import { localTextReaderStore, registerTextReaderRelease } from '@/services/localModels/modelStore';
import { TextReaderMissingError } from '@/utils/ocrErrors';
import { textReaderFiles } from '@/utils/textReaderFiles';

import type { OcrResult } from './OcrService';

type Reader = Awaited<ReturnType<typeof Ocr.create>>;
type ReaderOptions = Parameters<typeof Ocr.create>[0];

let reader: Promise<Reader> | null = null;

registerTextReaderRelease(async () => {
  reader = null;
});

// The native module takes raw file paths, not file:// URIs.
const plainPath = (uri: string) => (uri.startsWith('file://') ? uri.slice('file://'.length) : uri);

async function createReader(): Promise<Reader> {
  const installed = await localTextReaderStore.getInstalled();
  if (!installed) {
    throw new TextReaderMissingError();
  }

  const folder = installed.modelPath.slice(0, installed.modelPath.lastIndexOf('/'));
  const files = textReaderFiles(await FileSystem.readDirectoryAsync(folder));
  if (!files) {
    throw new TextReaderMissingError();
  }

  const path = (name: string) => plainPath(`${folder}/${name}`);

  // The library's types name these keys differently from what its native code requires.
  return Ocr.create({
    models: {
      detectionModelPath: path(files.detection),
      recognitionModelPath: path(files.recognition),
      classifierModelPath: path(files.classifier),
      dictionaryPath: path(files.dictionary),
    },
  } as unknown as ReaderOptions);
}

function loadReader(): Promise<Reader> {
  reader ??= createReader().catch((error) => {
    reader = null;
    throw error;
  });

  return reader;
}

export async function recognizeText(imageUri: string, _language?: string): Promise<OcrResult> {
  const startTime = Date.now();
  const lines = await (await loadReader()).detect(plainPath(imageUri));

  const text = lines.map((l) => l.text).join('\n');
  const avgScore = lines.length > 0 ? lines.reduce((sum, l) => sum + l.score, 0) / lines.length : 0;

  return {
    text,
    confidence: avgScore,
    blocks: lines.map((l) => ({
      text: l.text,
      confidence: l.score,
      frame: { x: l.frame.left, y: l.frame.top, width: l.frame.width, height: l.frame.height },
    })),
    processingTimeMs: Date.now() - startTime,
  };
}
