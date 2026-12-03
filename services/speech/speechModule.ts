export type SpeechModule =
  (typeof import('expo-speech-recognition'))['ExpoSpeechRecognitionModule'];

export function loadSpeechModule(): SpeechModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod: typeof import('expo-speech-recognition') = require('expo-speech-recognition');
  return mod.ExpoSpeechRecognitionModule;
}
