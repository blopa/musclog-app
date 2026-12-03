import { base64ToInt16, LOCAL_SPEECH_SAMPLE_RATE } from '@/utils/localSpeechAudio';

const CAPTURE_BUFFER_BYTES = 4096;

const ANDROID_VOICE_RECOGNITION_SOURCE = 6;

export type PcmCapture = {
  start(onChunk: (samples: Int16Array) => void): Promise<void>;
  stop(): Promise<void>;
};

type LiveAudioStream = {
  init(options: {
    sampleRate: number;
    channels: number;
    bitsPerSample: number;
    audioSource: number;
    bufferSize: number;
    wavFile: string;
  }): void;
  start(): void;
  stop(): Promise<string>;
  on(event: 'data', callback: (data: string) => void): { remove(): void };
};

function loadLiveAudioStream(): LiveAudioStream {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@fugood/react-native-audio-pcm-stream').default;
}

export function createPcmCapture(): PcmCapture {
  let subscription: { remove(): void } | null = null;
  let running = false;

  return {
    async start(onChunk) {
      const stream = loadLiveAudioStream();
      stream.init({
        sampleRate: LOCAL_SPEECH_SAMPLE_RATE,
        channels: 1,
        bitsPerSample: 16,
        audioSource: ANDROID_VOICE_RECOGNITION_SOURCE,
        bufferSize: CAPTURE_BUFFER_BYTES,
        wavFile: '',
      });
      subscription = stream.on('data', (data) => onChunk(base64ToInt16(data)));
      stream.start();
      running = true;
    },
    async stop() {
      subscription?.remove();
      subscription = null;
      if (!running) {
        return;
      }

      running = false;
      await loadLiveAudioStream().stop();
    },
  };
}
