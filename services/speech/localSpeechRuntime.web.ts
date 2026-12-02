import type { LocalSpeechRuntime } from '@/services/speech/localSpeechRuntime';

export const localSpeechRuntime: LocalSpeechRuntime = {
  load: () => Promise.reject(new Error('local speech recognition is not available on the web')),
  transcribe: () => ({
    promise: Promise.reject(new Error('local speech recognition is not available on the web')),
    stop: async () => undefined,
  }),
  release: async () => undefined,
};
