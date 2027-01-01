import * as FileSystem from 'expo-file-system/legacy';

import { TextReaderMissingError } from '@/utils/ocrErrors';
import {
  type DetectorSettings,
  detectorSettings,
  needsCyrillicReader,
  textReaderFiles,
} from '@/utils/textReaderFiles';

import type { OcrResult } from './OcrService';

export type ReaderOptions = DetectorSettings & {
  models: {
    detectionModelPath: string;
    recognitionModelPath: string;
    classifierModelPath: string;
    dictionaryPath: string;
  };
};

export type ReaderLine = {
  text: string;
  score: number;
  frame: { left: number; top: number; width: number; height: number };
};

export type ReaderEngine = {
  load: (options: ReaderOptions) => Promise<void>;
  detect: (path: string) => Promise<ReaderLine[]>;
  unload: () => Promise<void>;
};

// Both native readers take raw file paths, not file:// URIs.
const plainPath = (uri: string) => (uri.startsWith('file://') ? uri.slice('file://'.length) : uri);

let loaded: { key: string; engine: ReaderEngine; ready: Promise<void> } | null = null;

export async function releaseDownloadedReader(): Promise<void> {
  const session = loaded;
  loaded = null;
  await session?.engine.unload();
}

async function load(engine: ReaderEngine, modelPath: string, language?: string): Promise<void> {
  const folder = modelPath.slice(0, modelPath.lastIndexOf('/'));
  const files = textReaderFiles(await FileSystem.readDirectoryAsync(folder), language);
  if (!files) {
    throw new TextReaderMissingError();
  }

  const path = (name: string) => plainPath(`${folder}/${name}`);

  await engine.load({
    ...detectorSettings(files.detection),
    models: {
      detectionModelPath: path(files.detection),
      recognitionModelPath: path(files.recognition),
      classifierModelPath: path(files.classifier),
      dictionaryPath: path(files.dictionary),
    },
  });
}

export async function readWithDownloadedReader(
  engine: ReaderEngine,
  modelPath: string,
  imageUri: string,
  language?: string
): Promise<OcrResult> {
  const startTime = Date.now();
  const key = `${modelPath}|${needsCyrillicReader(language)}`;
  if (loaded?.key !== key) {
    loaded = {
      key,
      engine,
      ready: load(engine, modelPath, language).catch((error) => {
        loaded = null;
        throw error;
      }),
    };
  }

  await loaded.ready;

  const lines = await engine.detect(plainPath(imageUri));
  const scores = lines.map((line) => (Number.isFinite(line.score) ? line.score : 0));

  return {
    text: lines.map((line) => line.text).join('\n'),
    confidence: lines.length > 0 ? scores.reduce((sum, s) => sum + s, 0) / lines.length : 0,
    blocks: lines.map((line, index) => ({
      text: line.text,
      confidence: scores[index],
      frame: {
        x: line.frame.left,
        y: line.frame.top,
        width: line.frame.width,
        height: line.frame.height,
      },
    })),
    processingTimeMs: Date.now() - startTime,
  };
}
