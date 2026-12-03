import { reportModelFailure } from '@/services/localModels/modelFolders';

export type LocalTranscriptionOptions = {
  language: string;
  audioCtx: number;
};

export type LocalTranscription = {
  promise: Promise<{ text: string; aborted: boolean }>;
  stop: () => Promise<void>;
};

export type LocalSpeechRuntime = {
  load(modelPath: string): Promise<void>;
  transcribe(pcm: Int16Array, options: LocalTranscriptionOptions): LocalTranscription;
  release(): Promise<void>;
};

type WhisperContext = {
  transcribeData(
    data: ArrayBuffer,
    options: { language: string; audioCtx: number; temperatureInc: number }
  ): { stop: () => Promise<void>; promise: Promise<{ result: string; isAborted: boolean }> };
  release(): Promise<void>;
};

type WhisperModule = {
  initWhisper(options: {
    filePath: string;
    useGpu: boolean;
    useCoreMLIos: boolean;
  }): Promise<WhisperContext>;
};

let context: WhisperContext | null = null;
let loadedPath: string | null = null;
let loading: Promise<void> | null = null;

function loadWhisper(): WhisperModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('whisper.rn/index') as WhisperModule;
}

async function releaseContext(): Promise<void> {
  const previous = context;
  context = null;
  loadedPath = null;
  if (previous) {
    try {
      await previous.release();
    } catch (error) {
      reportModelFailure(error, 'speechRelease');
    }
  }
}

async function loadContext(modelPath: string): Promise<void> {
  await releaseContext();
  const { initWhisper } = loadWhisper();
  context = await initWhisper({ filePath: modelPath, useGpu: false, useCoreMLIos: false });
  loadedPath = modelPath;
}

export const localSpeechRuntime: LocalSpeechRuntime = {
  async load(modelPath) {
    if (loading) {
      await loading.catch(() => undefined);
    }

    if (context && loadedPath === modelPath) {
      return;
    }

    loading = loadContext(modelPath);
    try {
      await loading;
    } finally {
      loading = null;
    }
  },
  transcribe(pcm, options) {
    if (!context) {
      return {
        promise: Promise.reject(new Error('speech model not loaded')),
        stop: async () => undefined,
      };
    }

    const { promise, stop } = context.transcribeData(pcm.buffer as ArrayBuffer, {
      language: options.language,
      audioCtx: options.audioCtx,
      temperatureInc: 0,
    });

    return {
      stop,
      promise: promise.then((result) => ({ text: result.result, aborted: result.isAborted })),
    };
  },
  async release() {
    if (loading) {
      await loading.catch(() => undefined);
    }

    await releaseContext();
  },
};
