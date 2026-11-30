/**
 * The microphone level behind the hold-to-talk overlay's waveform (`VoiceWaveform`). Pure: the
 * recognizer's events go in through `useHoldToTranscribe`, the bars come out here.
 *
 * On a phone the level is measured: `expo-speech-recognition` sends `volumechange` events, a value
 * from -2 to 10 where anything at or below 0 is inaudible (Android's `onRmsChanged`, iOS's own
 * power reading scaled to the same range). A browser's Web Speech API reports no level at all, so
 * on the web every recognized burst of speech stands in for one (`speechBurstLevel`): the bars
 * show that words are arriving, not how loud they were.
 *
 * The waveform scrolls on its own sample clock (`WAVEFORM_TICK_MS`) rather than per event, because
 * the web's bursts are sparse and a waveform that only moved on events would freeze between them.
 */

export const VOICE_LEVEL_INTERVAL_MS = 60;

export const WAVEFORM_TICK_MS = 70;

export const WAVEFORM_BAR_COUNT = 32;

const NOISE_FLOOR = 1;

const MAX_VOLUME = 10;

const SILENT_DECAY = 0.6;

const SILENCE = 0.02;

function clampUnit(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  return Math.min(value, 1);
}

export function normalizeVoiceVolume(value: number): number {
  if (!Number.isFinite(value) || value <= NOISE_FLOOR) {
    return 0;
  }

  const share = (Math.min(value, MAX_VOLUME) - NOISE_FLOOR) / (MAX_VOLUME - NOISE_FLOOR);
  return Math.sqrt(share);
}

export function speechBurstLevel(previous: string, next: string): number {
  const added = next.trim().length - previous.trim().length;
  if (added <= 0) {
    return 0;
  }

  return Math.min(1, 0.45 + added * 0.05);
}

export type VoiceLevelMeter = {
  push: (level: number) => void;
  sample: () => number;
  reset: () => void;
};

export function createVoiceLevelMeter(): VoiceLevelMeter {
  let peak: number | null = null;
  let last = 0;

  return {
    push(level) {
      const clamped = clampUnit(level);
      peak = peak === null ? clamped : Math.max(peak, clamped);
    },
    sample() {
      const next = peak ?? last * SILENT_DECAY;
      peak = null;
      last = next < SILENCE ? 0 : next;
      return last;
    },
    reset() {
      peak = null;
      last = 0;
    },
  };
}

export function silentWaveform(size: number = WAVEFORM_BAR_COUNT): number[] {
  return Array.from({ length: Math.max(0, size) }, () => 0);
}

export function appendWaveformSample(
  bars: readonly number[],
  level: number,
  size: number = WAVEFORM_BAR_COUNT
): number[] {
  const kept = bars.slice(Math.max(0, bars.length - size + 1));
  return [...kept, clampUnit(level)];
}
