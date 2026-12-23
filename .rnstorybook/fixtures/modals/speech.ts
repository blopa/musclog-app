import { Platform } from 'react-native';

import type { SpeechAvailability } from '@/utils/speechAvailability';
const availability: SpeechAvailability = {
  readiness: 'ready',
  provider: Platform.OS === 'web' ? 'browser' : 'local',
  model: Platform.OS === 'web' ? null : 'tiny',
  reason: null,
};
export function useSpeechAvailability() {
  return availability;
}

export async function readSpeechAvailability() {
  return availability;
}

const noop = async () => {};

export function useSpeechLanguageDownload() {
  return noop;
}

export function speechModelDeviceOk() {
  return true;
}

export function speechModelReading() {
  return { supported: true, deviceOk: true, installed: false };
}

export function readSpeechModelReadings() {
  return { tiny: speechModelReading(), base: speechModelReading(), small: speechModelReading() };
}

export async function resolveLocalSpeechModelPath() {
  return null;
}
