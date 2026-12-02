import { SPEECH_LANGUAGES } from '@/constants/speechModels';

export const LOCAL_SPEECH_SAMPLE_RATE = 16000;

/** Whisper needs about a second of audio before a draft says anything useful. */
export const SPEECH_MIN_DRAFT_AUDIO_MS = 1200;

/**
 * Draft cadence. whisper.cpp's own stream example steps 0.5 s over a 5 s window on a fast CPU and
 * warns when audio piles up faster than it is decoded, so the step here follows the measured
 * decode time instead of a fixed value: never faster than 1.5 s of new audio, never more than
 * 5 s, and two decode times in between so a draft never queues behind the previous one.
 */
export const SPEECH_DRAFT_MIN_STEP_MS = 1500;
export const SPEECH_DRAFT_MAX_STEP_MS = 5000;
export const SPEECH_DRAFT_DECODE_SHARE = 2;

/** A slice longer than this is closed at its quietest point; Whisper encodes 30 s at most. */
export const SPEECH_SLICE_MAX_MS = 12000;
export const SPEECH_SLICE_QUIET_WINDOW_MS = 4000;

/** Below this much speech in a recording nothing is transcribed: silence makes Whisper invent words. */
export const SPEECH_MIN_SPEECH_MS = 250;

const SPEECH_RMS_THRESHOLD = 0.01;

const WHISPER_MIN_AUDIO_CTX = 256;
const WHISPER_MAX_AUDIO_CTX = 1500;
const WHISPER_AUDIO_CTX_PER_SECOND = 50;
const WHISPER_AUDIO_CTX_HEADROOM_S = 2;
const WHISPER_AUDIO_CTX_ALIGN = 64;

export function samplesToMs(sampleCount: number): number {
  return (sampleCount / LOCAL_SPEECH_SAMPLE_RATE) * 1000;
}

export function pcmRms(samples: Int16Array): number {
  if (samples.length === 0) {
    return 0;
  }

  let sum = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const value = (samples[index] ?? 0) / 32768;
    sum += value * value;
  }

  return Math.sqrt(sum / samples.length);
}

/** The recognizer's `volumechange` scale (-2 to 10, at or below 1 inaudible) that `normalizeVoiceVolume` reads. */
export function rmsToVoiceVolume(rms: number): number {
  const decibels = 20 * Math.log10(Math.max(rms, 1e-5));
  const value = 1 + ((decibels + 50) / 40) * 9;

  return Math.min(10, Math.max(-2, value));
}

export function isSpeechRms(rms: number): boolean {
  return rms >= SPEECH_RMS_THRESHOLD;
}

export function hasEnoughSpeech(speechMs: number): boolean {
  return speechMs >= SPEECH_MIN_SPEECH_MS;
}

export function nextDraftStepMs(lastDecodeMs: number | null): number {
  if (lastDecodeMs === null) {
    return SPEECH_DRAFT_MIN_STEP_MS;
  }

  return Math.min(
    SPEECH_DRAFT_MAX_STEP_MS,
    Math.max(SPEECH_DRAFT_MIN_STEP_MS, lastDecodeMs * SPEECH_DRAFT_DECODE_SHARE)
  );
}

export function shouldRunDraft(state: {
  decoding: boolean;
  sliceAudioMs: number;
  lastDraftAudioMs: number | null;
  lastDecodeMs: number | null;
}): boolean {
  if (state.decoding || state.sliceAudioMs < SPEECH_MIN_DRAFT_AUDIO_MS) {
    return false;
  }

  if (state.lastDraftAudioMs === null) {
    return true;
  }

  return state.sliceAudioMs - state.lastDraftAudioMs >= nextDraftStepMs(state.lastDecodeMs);
}

/** The encoder window for a clip: its length plus 2 s, in 64s, between 256 and the model's 1500. */
export function whisperAudioCtx(audioMs: number): number {
  const wanted = Math.ceil(
    (audioMs / 1000 + WHISPER_AUDIO_CTX_HEADROOM_S) * WHISPER_AUDIO_CTX_PER_SECOND
  );
  const aligned = Math.ceil(wanted / WHISPER_AUDIO_CTX_ALIGN) * WHISPER_AUDIO_CTX_ALIGN;

  return Math.min(WHISPER_MAX_AUDIO_CTX, Math.max(WHISPER_MIN_AUDIO_CTX, aligned));
}

export function whisperLanguage(locale: string): string {
  const language = locale.split(/[-_]/)[0]?.toLowerCase() ?? '';

  return (SPEECH_LANGUAGES as readonly string[]).includes(language) ? language : 'auto';
}

const NON_SPEECH_TAGS = /\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|[♪♫]/g;

export function cleanWhisperText(raw: string): string {
  return raw.replace(NON_SPEECH_TAGS, ' ').replace(/\s+/g, ' ').trim();
}

export function concatInt16(chunks: readonly Int16Array[]): Int16Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Int16Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  return merged;
}

export function base64ToInt16(base64: string): Int16Array {
  const binary = atob(base64);
  const length = binary.length - (binary.length % 2);
  const samples = new Int16Array(length / 2);
  for (let index = 0; index < samples.length; index += 1) {
    const low = binary.charCodeAt(index * 2);
    const high = binary.charCodeAt(index * 2 + 1);
    const value = (high << 8) | low;
    samples[index] = value >= 0x8000 ? value - 0x10000 : value;
  }

  return samples;
}

/**
 * Where a slice that has grown past `SPEECH_SLICE_MAX_MS` is cut: after the quietest chunk in its
 * last `SPEECH_SLICE_QUIET_WINDOW_MS`, so a word is rarely split. Returns how many chunks the
 * closed slice keeps, or null while the slice is still short enough.
 */
export function findSliceCut(
  chunkSampleCounts: readonly number[],
  chunkRms: readonly number[]
): number | null {
  const totalSamples = chunkSampleCounts.reduce((sum, count) => sum + count, 0);
  if (samplesToMs(totalSamples) < SPEECH_SLICE_MAX_MS) {
    return null;
  }

  const windowStartMs = samplesToMs(totalSamples) - SPEECH_SLICE_QUIET_WINDOW_MS;
  let elapsed = 0;
  let bestCut = chunkSampleCounts.length;
  let bestRms = Infinity;
  for (let index = 0; index < chunkSampleCounts.length - 1; index += 1) {
    const chunkMs = samplesToMs(chunkSampleCounts[index] ?? 0);
    const rms = chunkRms[index] ?? 0;
    if (elapsed >= windowStartMs && rms < bestRms) {
      bestRms = rms;
      bestCut = index + 1;
    }

    elapsed += chunkMs;
  }

  return bestCut;
}
