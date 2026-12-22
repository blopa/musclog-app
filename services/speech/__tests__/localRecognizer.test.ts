import {
  createLocalRecognizer,
  LOCAL_FINISH_TIMEOUT_MS,
  type LocalRecognizerDeps,
} from '@/services/speech/localRecognizer';
import type { LocalSpeechRuntime, LocalTranscription } from '@/services/speech/localSpeechRuntime';
import type { PcmCapture } from '@/services/speech/pcmCapture';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const SAMPLES_PER_SECOND = 16000;
const LOUD = 3000;

function speechChunk(seconds = 1): Int16Array {
  return new Int16Array(SAMPLES_PER_SECOND * seconds).fill(LOUD);
}

function silentChunk(seconds = 1): Int16Array {
  return new Int16Array(SAMPLES_PER_SECOND * seconds);
}

type Deferred = {
  transcription: LocalTranscription;
  resolve: (value: { text: string; aborted: boolean }) => void;
  reject: (error: unknown) => void;
  stop: jest.Mock;
};

function deferredTranscription(): Deferred {
  let resolve!: Deferred['resolve'];
  let reject!: Deferred['reject'];
  const promise = new Promise<{ text: string; aborted: boolean }>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  const stop = jest.fn(async () => undefined);

  return { transcription: { promise, stop }, resolve, reject, stop };
}

async function flush(): Promise<void> {
  for (let index = 0; index < 10; index += 1) {
    await jest.advanceTimersByTimeAsync(20);
  }
}

function setup(overrides: Partial<LocalRecognizerDeps> = {}) {
  let now = 0;
  const queued: Deferred[] = [];
  const transcribe = jest.fn((): LocalTranscription => {
    const next = queued.shift();
    if (next) {
      return next.transcription;
    }

    return { promise: Promise.resolve({ text: '', aborted: false }), stop: async () => undefined };
  });
  const runtime: LocalSpeechRuntime = {
    load: jest.fn(async () => undefined),
    transcribe,
    release: jest.fn(async () => undefined),
  };
  let onChunk: ((samples: Int16Array) => void) | null = null;
  const capture: PcmCapture & { start: jest.Mock; stop: jest.Mock } = {
    start: jest.fn(async (callback: (samples: Int16Array) => void) => {
      onChunk = callback;
    }),
    stop: jest.fn(async () => undefined),
  };
  const deps: LocalRecognizerDeps = {
    runtime,
    capture,
    resolveModelPath: jest.fn(async () => '/models/ggml-base.bin'),
    now: () => now,
    ...overrides,
  };
  const recognizer = createLocalRecognizer(deps);
  const events: { type: string; payload: unknown }[] = [];
  for (const type of ['start', 'result', 'error', 'end', 'volumechange'] as const) {
    recognizer.addListener(type, (payload) => events.push({ type, payload }));
  }

  return {
    recognizer,
    runtime,
    capture,
    transcribe,
    events,
    queue: (deferred: Deferred) => queued.push(deferred),
    push: (samples: Int16Array) => onChunk?.(samples),
    advanceClock: (ms: number) => {
      now += ms;
    },
    types: () => events.map((event) => event.type).filter((type) => type !== 'volumechange'),
    resultTexts: () =>
      events
        .filter((event) => event.type === 'result')
        .map((event) => {
          const payload = event.payload as { isFinal: boolean; results: { transcript: string }[] };

          return { text: payload.results[0]?.transcript, isFinal: payload.isFinal };
        }),
  };
}

describe('createLocalRecognizer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('emits start once the model is loaded and capture has begun', async () => {
    const env = setup();

    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    expect(env.runtime.load).toHaveBeenCalledWith('/models/ggml-base.bin');
    expect(env.capture.start).toHaveBeenCalledTimes(1);
    expect(env.types()).toEqual(['start']);
  });

  it('emits a draft transcript once enough audio has arrived and waits for the cadence before the next one', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    env.push(speechChunk());
    await flush();
    expect(env.transcribe).not.toHaveBeenCalled();

    env.push(speechChunk());
    await flush();
    expect(env.transcribe).toHaveBeenCalledTimes(1);
    expect(env.transcribe.mock.calls[0]?.[0]).toHaveLength(SAMPLES_PER_SECOND * 2);

    env.push(speechChunk());
    await flush();
    expect(env.transcribe).toHaveBeenCalledTimes(1);

    env.push(speechChunk());
    await flush();
    expect(env.transcribe).toHaveBeenCalledTimes(2);
  });

  it('cleans non-speech tags out of draft text before emitting it as not final', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    const draft = deferredTranscription();
    env.queue(draft);
    env.push(speechChunk());
    env.push(speechChunk());
    await flush();
    draft.resolve({ text: '  [MUSIC] hello  (laughs) there *sigh* ', aborted: false });
    await flush();

    expect(env.resultTexts()).toEqual([{ text: 'hello there', isFinal: false }]);
  });

  it('decodes the whole recording on stop and emits a final result before end', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();
    env.push(speechChunk());
    env.push(speechChunk());
    env.push(speechChunk());
    env.transcribe.mockImplementation(() => ({
      promise: Promise.resolve({ text: 'final words', aborted: false }),
      stop: async () => undefined,
    }));

    env.recognizer.stop();
    await flush();

    const finalCall = env.transcribe.mock.calls.at(-1);
    expect(finalCall?.[0]).toHaveLength(SAMPLES_PER_SECOND * 3);
    expect(env.capture.stop).toHaveBeenCalled();
    expect(env.types().slice(-2)).toEqual(['result', 'end']);
    expect(env.resultTexts().at(-1)).toEqual({ text: 'final words', isFinal: true });
  });

  it('ends with a no-speech error when the recording is silent', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();
    env.push(silentChunk(2));

    env.recognizer.stop();
    await flush();

    expect(env.transcribe).not.toHaveBeenCalled();
    expect(env.types()).toEqual(['start', 'error', 'end']);
    expect(env.events.find((event) => event.type === 'error')?.payload).toMatchObject({
      error: 'no-speech',
    });
  });

  it('reports no-speech when the decoder returns only non-speech text', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();
    env.push(speechChunk(1));
    env.transcribe.mockImplementationOnce(() => ({
      promise: Promise.resolve({ text: ' [BLANK_AUDIO] ', aborted: false }),
      stop: async () => undefined,
    }));
    env.recognizer.stop();
    await flush();

    expect(env.resultTexts()).toEqual([]);
    expect(env.types().slice(-2)).toEqual(['error', 'end']);
    expect(env.events.at(-2)?.payload).toMatchObject({ error: 'no-speech' });
  });

  it('emits a client error and still ends when the final decode fails', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();
    env.push(speechChunk(1));
    const failing = deferredTranscription();
    env.queue(failing);

    env.recognizer.stop();
    await flush();
    failing.reject(new Error('decoder crashed'));
    await flush();

    expect(env.types().slice(-2)).toEqual(['error', 'end']);
    expect(env.events.at(-2)?.payload).toMatchObject({ error: 'client' });
  });

  it('abort ends without a final result and releases the capture', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();
    env.push(speechChunk(2));

    const callsBeforeAbort = env.transcribe.mock.calls.length;
    env.recognizer.abort();
    await flush();

    expect(env.capture.stop).toHaveBeenCalledTimes(1);
    expect(env.transcribe).toHaveBeenCalledTimes(callsBeforeAbort);
    expect(env.types()).toEqual(['start', 'end']);
    expect(env.resultTexts()).toEqual([]);
  });

  it('does not deliver a draft that finishes after abort', async () => {
    const env = setup();
    const draft = deferredTranscription();
    env.queue(draft);
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();
    env.push(speechChunk());
    env.push(speechChunk());
    await flush();

    env.recognizer.abort();
    await flush();
    draft.resolve({ text: 'late words', aborted: false });
    await flush();

    expect(draft.stop).toHaveBeenCalled();
    expect(env.resultTexts()).toEqual([]);
    expect(env.types().filter((type) => type === 'end')).toHaveLength(1);
  });

  it('ignores audio that arrives after abort', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();
    env.recognizer.abort();
    await flush();

    env.push(speechChunk(3));
    await flush();

    expect(env.transcribe).not.toHaveBeenCalled();
    expect(env.types().filter((type) => type === 'end')).toHaveLength(1);
  });

  it('cuts a slice that passes twelve seconds at its quietest point and keeps the rest for later', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    for (let second = 0; second < 12; second += 1) {
      env.push(second === 10 ? silentChunk() : speechChunk());
      await flush();
    }

    const closedCall = env.transcribe.mock.calls.find(
      (call) => call[0].length === SAMPLES_PER_SECOND * 11
    );
    expect(closedCall).toBeDefined();

    env.recognizer.stop();
    await flush();
    expect(env.transcribe.mock.calls.at(-1)?.[0]).toHaveLength(SAMPLES_PER_SECOND);
  });

  it('returns no-speech when the model path cannot be resolved', async () => {
    const env = setup({ resolveModelPath: jest.fn(async () => null) });

    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    expect(env.runtime.load).not.toHaveBeenCalled();
    expect(env.capture.start).not.toHaveBeenCalled();
    expect(env.types()).toEqual(['error', 'end']);
    expect(env.events[0]?.payload).toMatchObject({ error: 'service-not-allowed' });
  });

  it('emits audio-capture and ends when the microphone fails to start', async () => {
    const env = setup();
    env.capture.start.mockImplementationOnce(async () => {
      throw new Error('mic busy');
    });

    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    expect(env.types()).toEqual(['error', 'end']);
    expect(env.events[0]?.payload).toMatchObject({ error: 'audio-capture' });
  });

  it('ends once and cleanly when stop is called before start has finished', async () => {
    const env = setup();
    env.recognizer.start({ lang: 'en-US' } as never);
    env.recognizer.stop();
    env.recognizer.stop();
    await flush();

    expect(env.types().filter((type) => type === 'end')).toHaveLength(1);
    expect(env.types().at(-1)).toBe('end');
  });

  it('exposes the shared finish timeout', () => {
    const env = setup();

    expect(env.recognizer.finishTimeoutMs).toBe(LOCAL_FINISH_TIMEOUT_MS);
  });

  it('does not abort a committed slice on stop and waits for its final result', async () => {
    const env = setup();
    const sliceDecode = deferredTranscription();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    // Push 10s speech + 1s silence (flushing so any early draft finishes), then 1s speech to trigger closeSlice
    for (let second = 0; second < 10; second += 1) {
      env.push(speechChunk());
      await flush();
    }
    env.push(silentChunk());
    await flush();
    env.queue(sliceDecode);
    env.push(speechChunk());
    await flush();

    env.recognizer.stop();
    await flush();

    expect(sliceDecode.stop).not.toHaveBeenCalled();
    expect(env.types().filter((type) => type === 'end')).toHaveLength(0);

    sliceDecode.resolve({ text: 'committed slice text', aborted: false });
    await flush();

    expect(env.resultTexts()).toContainEqual({ text: 'committed slice text', isFinal: true });
    expect(env.types().at(-1)).toBe('end');
  });

  it('does not start a concurrent draft while a committed slice is decoding', async () => {
    const env = setup();
    const sliceDecode = deferredTranscription();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    for (let second = 0; second < 10; second += 1) {
      env.push(speechChunk());
      await flush();
    }
    env.push(silentChunk());
    await flush();
    env.queue(sliceDecode);
    env.push(speechChunk());
    await flush();

    const callsDuringSlice = env.transcribe.mock.calls.length;

    // More audio arrives while committed slice is still decoding; draft must not run concurrently
    env.push(speechChunk());
    env.push(speechChunk());
    await flush();

    expect(env.transcribe).toHaveBeenCalledTimes(callsDuringSlice);

    sliceDecode.resolve({ text: 'first slice', aborted: false });
    await flush();
  });

  it('starts the committed slice the moment the aborted draft settles, without waiting on a timer', async () => {
    const env = setup();
    const draft = deferredTranscription();
    env.recognizer.start({ lang: 'en-US' } as never);
    await flush();

    env.queue(draft);
    env.push(speechChunk());
    await flush();
    env.push(speechChunk());
    await flush();
    expect(env.transcribe).toHaveBeenCalledTimes(1);

    for (let second = 2; second < 12; second += 1) {
      env.push(second === 10 ? silentChunk() : speechChunk());
      await flush();
    }

    expect(draft.stop).toHaveBeenCalled();
    expect(env.transcribe).toHaveBeenCalledTimes(1);

    draft.resolve({ text: '', aborted: true });
    await jest.advanceTimersByTimeAsync(0);

    expect(env.transcribe).toHaveBeenCalledTimes(2);
    expect(env.transcribe.mock.calls[1][0]).toHaveLength(SAMPLES_PER_SECOND * 11);
  });
});
