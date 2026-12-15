import type { NavCenterAction, ResolvedNavCenterAction } from '@/constants/settings';
import type { TrackingFocus } from '@/constants/trackingFocus';

/** Android 13 (API 33): the first version with a strictly on-device recognizer. */
export const MIN_ANDROID_ON_DEVICE_SPEECH_API = 33;

export const MIN_VOICE_HOLD_MS = 400;

export const VOICE_FINISH_TIMEOUT_MS = 6000;

export const MAX_LOCKED_SILENT_RESTARTS = 3;

export type SpeechPlatform = { OS: string; Version: string | number };

export function browserHasSpeechRecognition(scope: object = globalThis): boolean {
  return 'SpeechRecognition' in scope || 'webkitSpeechRecognition' in scope;
}

/** The choice is the person's, with `'auto'` adapting to the focus and what the device can run. */
export function resolveNavCenterAction(
  choice: NavCenterAction,
  context: {
    hasCamera: boolean;
    focus?: TrackingFocus;
    voiceCommandsReady?: boolean;
  }
): ResolvedNavCenterAction | null {
  if (choice === 'voice') {
    return 'voice';
  }

  if (choice === 'camera') {
    return context.hasCamera ? 'camera' : null;
  }

  if (context.focus === 'workout' && context.voiceCommandsReady) {
    return 'voice';
  }

  if (context.hasCamera) {
    return 'camera';
  }

  if (context.voiceCommandsReady) {
    return 'voice';
  }

  return null;
}

/** Leaving a microphone that cannot record is always allowed; entering one needs it ready. */
export function canSwitchCenterAction(
  centerAction: ResolvedNavCenterAction,
  device: { hasCamera: boolean; voiceReady: boolean }
): boolean {
  return device.hasCamera && (centerAction === 'voice' || device.voiceReady);
}

/** expo-speech-recognition emits final segments and replaces the current interim segment. */
export type Transcript = { readonly finals: readonly string[]; readonly interim: string };

export const EMPTY_TRANSCRIPT: Transcript = { finals: [], interim: '' };

export function applySpeechResult(
  transcript: Transcript,
  result: { text: string; isFinal: boolean }
): Transcript {
  const text = result.text.trim();

  if (!result.isFinal) {
    return { finals: transcript.finals, interim: text };
  }

  return { finals: text ? [...transcript.finals, text] : transcript.finals, interim: '' };
}

export function commitInterim(transcript: Transcript): Transcript {
  return transcript.interim
    ? applySpeechResult(transcript, { text: transcript.interim, isFinal: true })
    : transcript;
}

export function shouldResumeLockedHold(session: {
  failure: VoiceFailure | null;
  silentRestarts: number;
}): boolean {
  const onlySilence = session.failure === null || session.failure === 'nothingHeard';

  return onlySilence && session.silentRestarts < MAX_LOCKED_SILENT_RESTARTS;
}

export function transcriptText(transcript: Transcript): string {
  return [...transcript.finals, transcript.interim].filter((part) => part.length > 0).join(' ');
}

export const VOICE_FAILURES = [
  'permission',
  'languageMissing',
  'unavailable',
  'nothingHeard',
  'failed',
  /** Web only, and not a fault: what the browser does with the audio, to accept before a hold. */
  'browserNotice',
] as const;
export type VoiceFailure = (typeof VOICE_FAILURES)[number];

const BLOCKING_FAILURES: ReadonlySet<VoiceFailure> = new Set([
  'permission',
  'languageMissing',
  'unavailable',
]);

export function voiceFailureForError(code: string): VoiceFailure | null {
  switch (code) {
    case 'aborted':
      return null;
    case 'not-allowed':
      return 'permission';
    case 'language-not-supported':
      return 'languageMissing';
    case 'service-not-allowed':
    case 'network':
      return 'unavailable';
    case 'no-speech':
    case 'speech-timeout':
      return 'nothingHeard';
    default:
      return 'failed';
  }
}

export type VoiceOutcome =
  | { kind: 'text'; text: string }
  | { kind: 'failure'; failure: VoiceFailure }
  | { kind: 'tooShort' };

export function voiceOutcome(hold: {
  text: string;
  failure: VoiceFailure | null;
  heldMs: number;
}): VoiceOutcome {
  const text = hold.text.trim();

  if (text) {
    return { kind: 'text', text };
  }

  if (hold.failure && BLOCKING_FAILURES.has(hold.failure)) {
    return { kind: 'failure', failure: hold.failure };
  }

  if (hold.heldMs < MIN_VOICE_HOLD_MS) {
    return { kind: 'tooShort' };
  }

  return { kind: 'failure', failure: hold.failure ?? 'nothingHeard' };
}

export const VOICE_CAPTION_MAX_CHARS = 220;

export function voiceCaption(text: string, maxChars: number = VOICE_CAPTION_MAX_CHARS): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) {
    return trimmed;
  }

  const tail = trimmed.slice(trimmed.length - maxChars);
  const space = tail.indexOf(' ');
  const fromWord = space >= 0 && space < tail.length - 1 ? tail.slice(space + 1) : tail;

  return `…${fromWord.trimStart()}`;
}

export type VoiceCaptionSize = 'large' | 'medium' | 'small';

export function voiceCaptionSize(caption: string): VoiceCaptionSize {
  if (caption.length <= 60) {
    return 'large';
  }

  if (caption.length <= 140) {
    return 'medium';
  }

  return 'small';
}
