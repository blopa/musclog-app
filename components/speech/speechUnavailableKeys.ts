import type { SpeechUnavailableReason } from '@/utils/speechAvailability';

export const SPEECH_UNAVAILABLE_KEYS: Record<SpeechUnavailableReason, string> = {
  platform: 'speechRecognition.unavailable.platform',
  systemNoService: 'speechRecognition.unavailable.systemNoService',
  systemNotOnDevice: 'speechRecognition.unavailable.systemNotOnDevice',
  localUnsupported: 'speechRecognition.unavailable.localUnsupported',
  localNotInstalled: 'speechRecognition.unavailable.localNotInstalled',
};
