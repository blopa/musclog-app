import type {
  ExpoSpeechRecognitionErrorCode,
  ExpoSpeechRecognitionNativeEventMap,
  ExpoSpeechRecognitionOptions,
} from 'expo-speech-recognition';

import type { LocalSpeechRuntime, LocalTranscription } from '@/services/speech/localSpeechRuntime';
import type { PcmCapture } from '@/services/speech/pcmCapture';
import { handleError } from '@/utils/handleError';
import {
  cleanWhisperText,
  concatInt16,
  findSliceCut,
  hasEnoughSpeech,
  isSpeechRms,
  pcmRms,
  rmsToVoiceVolume,
  samplesToMs,
  shouldRunDraft,
  whisperAudioCtx,
  whisperLanguage,
} from '@/utils/localSpeechAudio';

export type RecognizerEvent = 'start' | 'result' | 'error' | 'end' | 'volumechange';

export type SpeechRecognizer = {
  addListener<K extends RecognizerEvent>(
    event: K,
    listener: (payload: ExpoSpeechRecognitionNativeEventMap[K]) => void
  ): { remove: () => void };
  start(options: ExpoSpeechRecognitionOptions): void;
  stop(): void;
  abort(): void;
  /** How long a released hold waits for the final text; absent means the shared default. */
  finishTimeoutMs?: number;
};

export const LOCAL_FINISH_TIMEOUT_MS = 20000;

export type LocalRecognizerDeps = {
  runtime: LocalSpeechRuntime;
  capture: PcmCapture;
  resolveModelPath: () => Promise<string | null>;
  now: () => number;
};

type Slice = { chunks: Int16Array[]; rms: number[] };

type Run = {
  language: string;
  slice: Slice;
  capturing: boolean;
  stopping: boolean;
  cancelled: boolean;
  ended: boolean;
  hasText: boolean;
  decoding: 'draft' | 'slice' | null;
  draft: Promise<void> | null;
  lastDraftAudioMs: number | null;
  lastDecodeMs: number | null;
  current: LocalTranscription | null;
  pending: Promise<void>;
};

type Listener = (payload: never) => void;

function sliceAudioMs(slice: Slice): number {
  return samplesToMs(slice.chunks.reduce((sum, chunk) => sum + chunk.length, 0));
}

function sliceSpeechMs(slice: Slice): number {
  return slice.chunks.reduce(
    (sum, chunk, index) =>
      isSpeechRms(slice.rms[index] ?? 0) ? sum + samplesToMs(chunk.length) : sum,
    0
  );
}

export function createLocalRecognizer(deps: LocalRecognizerDeps): SpeechRecognizer {
  const listeners: Record<RecognizerEvent, Set<Listener>> = {
    start: new Set(),
    result: new Set(),
    error: new Set(),
    end: new Set(),
    volumechange: new Set(),
  };
  let run: Run | null = null;

  function emit<K extends RecognizerEvent>(
    event: K,
    payload: ExpoSpeechRecognitionNativeEventMap[K]
  ): void {
    for (const listener of [...listeners[event]]) {
      (listener as (value: ExpoSpeechRecognitionNativeEventMap[K]) => void)(payload);
    }
  }

  function emitText(text: string, isFinal: boolean): void {
    emit('result', { isFinal, results: [{ transcript: text, confidence: -1, segments: [] }] });
  }

  function emitError(code: ExpoSpeechRecognitionErrorCode): void {
    emit('error', { error: code, message: code });
  }

  function live(current: Run): boolean {
    return run === current && !current.cancelled && !current.ended;
  }

  function end(current: Run): void {
    if (current.ended) {
      return;
    }

    current.ended = true;
    emit('end', null);
  }

  async function decode(current: Run, pcm: Int16Array): Promise<string | null> {
    const startedAt = deps.now();
    const transcription = deps.runtime.transcribe(pcm, {
      language: current.language,
      audioCtx: whisperAudioCtx(samplesToMs(pcm.length)),
    });
    current.current = transcription;
    try {
      const result = await transcription.promise;
      current.lastDecodeMs = deps.now() - startedAt;

      return result.aborted ? null : cleanWhisperText(result.text);
    } finally {
      current.current = null;
    }
  }

  async function abortDraft(current: Run): Promise<void> {
    const draft = current.draft;
    if (!draft) {
      return;
    }

    await current.current?.stop().catch(() => undefined);
    await draft;
  }

  function runDraft(current: Run): void {
    const { slice } = current;
    if (
      !shouldRunDraft({
        decoding: current.decoding !== null,
        sliceAudioMs: sliceAudioMs(slice),
        lastDraftAudioMs: current.lastDraftAudioMs,
        lastDecodeMs: current.lastDecodeMs,
      }) ||
      !hasEnoughSpeech(sliceSpeechMs(slice))
    ) {
      return;
    }

    current.decoding = 'draft';
    current.lastDraftAudioMs = sliceAudioMs(slice);
    current.draft = decode(current, concatInt16(slice.chunks))
      .then((text) => {
        if (text && live(current) && !current.stopping) {
          emitText(text, false);
        }
      })
      .catch((error: unknown) => handleError(error, 'speech.localDraft', { showSnackbar: false }))
      .finally(() => {
        current.decoding = null;
        current.draft = null;
      });
  }

  function closeSlice(current: Run, keepChunks: number): void {
    const closed: Slice = {
      chunks: current.slice.chunks.splice(0, keepChunks),
      rms: current.slice.rms.splice(0, keepChunks),
    };
    current.lastDraftAudioMs = null;
    current.pending = current.pending.then(async () => {
      await abortDraft(current);
      if (!hasEnoughSpeech(sliceSpeechMs(closed)) || current.cancelled) {
        return;
      }

      current.decoding = 'slice';
      try {
        const text = await decode(current, concatInt16(closed.chunks));
        if (text && !current.cancelled) {
          current.hasText = true;
          emitText(text, true);
        }
      } catch (error) {
        handleError(error, 'speech.localSlice', { showSnackbar: false });
      } finally {
        current.decoding = null;
      }
    });
  }

  function onChunk(current: Run, samples: Int16Array): void {
    if (!live(current) || current.stopping) {
      return;
    }

    const rms = pcmRms(samples);
    emit('volumechange', { value: rmsToVoiceVolume(rms) });
    current.slice.chunks.push(samples);
    current.slice.rms.push(rms);
    const cut = findSliceCut(
      current.slice.chunks.map((chunk) => chunk.length),
      current.slice.rms
    );
    if (cut !== null) {
      closeSlice(current, cut);
      return;
    }

    runDraft(current);
  }

  async function begin(current: Run): Promise<void> {
    try {
      const modelPath = await deps.resolveModelPath();
      if (!modelPath) {
        emitError('service-not-allowed');
        end(current);
        return;
      }

      await deps.runtime.load(modelPath);
      if (current.cancelled || current.stopping) {
        return;
      }

      await deps.capture.start((samples) => onChunk(current, samples));
      current.capturing = true;
      if (current.cancelled || current.stopping) {
        await deps.capture.stop().catch(() => undefined);
        return;
      }

      emit('start', null);
    } catch (error) {
      handleError(error, 'speech.localStart', { showSnackbar: false });
      if (live(current)) {
        emitError('audio-capture');
        end(current);
      }
    }
  }

  async function finish(current: Run): Promise<void> {
    if (current.stopping || current.cancelled || current.ended) {
      return;
    }

    current.stopping = true;
    try {
      if (current.capturing) {
        await deps.capture.stop().catch(() => undefined);
      }

      await current.pending;
      await abortDraft(current);
      if (!live(current)) {
        return;
      }

      if (hasEnoughSpeech(sliceSpeechMs(current.slice))) {
        const text = await decode(current, concatInt16(current.slice.chunks));
        if (text && live(current)) {
          current.hasText = true;
          emitText(text, true);
        }
      }

      if (live(current) && !current.hasText) {
        emitError('no-speech');
      }
    } catch (error) {
      handleError(error, 'speech.localFinal', { showSnackbar: false });
      if (live(current)) {
        emitError('client');
      }
    } finally {
      end(current);
    }
  }

  return {
    finishTimeoutMs: LOCAL_FINISH_TIMEOUT_MS,
    addListener(event, listener) {
      const set = listeners[event];
      set.add(listener as Listener);

      return { remove: () => set.delete(listener as Listener) };
    },
    start(options) {
      const current: Run = {
        language: whisperLanguage(options.lang ?? ''),
        slice: { chunks: [], rms: [] },
        capturing: false,
        stopping: false,
        cancelled: false,
        ended: false,
        hasText: false,
        decoding: null,
        draft: null,
        lastDraftAudioMs: null,
        lastDecodeMs: null,
        current: null,
        pending: Promise.resolve(),
      };
      run = current;
      void begin(current);
    },
    stop() {
      if (run) {
        void finish(run);
      }
    },
    abort() {
      const current = run;
      if (!current || current.cancelled) {
        return;
      }

      current.cancelled = true;
      void current.current?.stop().catch(() => undefined);
      void deps.capture.stop().catch(() => undefined);
      end(current);
    },
  };
}
