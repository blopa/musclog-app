import type { PcmCapture } from '@/services/speech/pcmCapture';

export function createPcmCapture(): PcmCapture {
  return {
    start: () => Promise.reject(new Error('microphone capture is not available on the web')),
    stop: async () => undefined,
  };
}
