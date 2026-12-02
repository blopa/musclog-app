import {
  base64ToInt16,
  cleanWhisperText,
  concatInt16,
  findSliceCut,
  hasEnoughSpeech,
  isSpeechRms,
  nextDraftStepMs,
  pcmRms,
  rmsToVoiceVolume,
  samplesToMs,
  shouldRunDraft,
  whisperAudioCtx,
  whisperLanguage,
} from '@/utils/localSpeechAudio';

describe('samplesToMs', () => {
  it('converts 16 kHz samples to milliseconds', () => {
    expect(samplesToMs(16000)).toBe(1000);
  });
});

describe('pcmRms', () => {
  it('is zero for silence', () => {
    expect(pcmRms(new Int16Array(160))).toBe(0);
  });

  it('is about one for a full-scale constant signal', () => {
    expect(pcmRms(new Int16Array(160).fill(32767))).toBeCloseTo(1, 3);
  });

  it('is zero for an empty buffer', () => {
    expect(pcmRms(new Int16Array(0))).toBe(0);
  });
});

describe('rmsToVoiceVolume', () => {
  it('clamps silence to the bottom of the recognizer scale', () => {
    expect(rmsToVoiceVolume(0)).toBe(-2);
  });

  it('clamps full-scale input to the top of the recognizer scale', () => {
    expect(rmsToVoiceVolume(1)).toBe(10);
  });

  it('places moderate speech between six and ten', () => {
    const value = rmsToVoiceVolume(0.3);

    expect(value).toBeGreaterThanOrEqual(6);
    expect(value).toBeLessThanOrEqual(10);
  });

  it('never gives a quieter input a larger value', () => {
    const levels = [0.0001, 0.001, 0.01, 0.1, 0.3, 1];
    const values = levels.map(rmsToVoiceVolume);

    for (let index = 1; index < values.length; index += 1) {
      expect(values[index]).toBeGreaterThanOrEqual(values[index - 1] ?? -Infinity);
    }
  });
});

describe('isSpeechRms', () => {
  it('rejects a level below the threshold', () => {
    expect(isSpeechRms(0.005)).toBe(false);
  });

  it('accepts a level above the threshold', () => {
    expect(isSpeechRms(0.02)).toBe(true);
  });
});

describe('hasEnoughSpeech', () => {
  it('rejects 249 ms of speech', () => {
    expect(hasEnoughSpeech(249)).toBe(false);
  });

  it('accepts 250 ms of speech', () => {
    expect(hasEnoughSpeech(250)).toBe(true);
  });
});

describe('nextDraftStepMs', () => {
  it('uses the minimum step before any decode has been timed', () => {
    expect(nextDraftStepMs(null)).toBe(1500);
  });

  it('clamps a fast decode up to the minimum step', () => {
    expect(nextDraftStepMs(100)).toBe(1500);
  });

  it('follows two decode times between the limits', () => {
    expect(nextDraftStepMs(1000)).toBe(2000);
  });

  it('clamps a slow decode down to the maximum step', () => {
    expect(nextDraftStepMs(10000)).toBe(5000);
  });
});

describe('shouldRunDraft', () => {
  it('does not run while a decode is in flight', () => {
    expect(
      shouldRunDraft({
        decoding: true,
        sliceAudioMs: 5000,
        lastDraftAudioMs: null,
        lastDecodeMs: null,
      })
    ).toBe(false);
  });

  it('does not run under 1200 ms of slice audio', () => {
    expect(
      shouldRunDraft({
        decoding: false,
        sliceAudioMs: 1199,
        lastDraftAudioMs: null,
        lastDecodeMs: null,
      })
    ).toBe(false);
  });

  it('runs the first draft at 1200 ms of audio', () => {
    expect(
      shouldRunDraft({
        decoding: false,
        sliceAudioMs: 1200,
        lastDraftAudioMs: null,
        lastDecodeMs: null,
      })
    ).toBe(true);
  });

  it('waits for the step of new audio after the previous draft', () => {
    const state = { decoding: false, lastDraftAudioMs: 1200, lastDecodeMs: 500 };

    expect(shouldRunDraft({ ...state, sliceAudioMs: 2600 })).toBe(false);
    expect(shouldRunDraft({ ...state, sliceAudioMs: 2700 })).toBe(true);
  });

  it('needs five seconds of new audio after a slow decode', () => {
    const state = { decoding: false, lastDraftAudioMs: 1200, lastDecodeMs: 2500 };

    expect(shouldRunDraft({ ...state, sliceAudioMs: 6100 })).toBe(false);
    expect(shouldRunDraft({ ...state, sliceAudioMs: 6200 })).toBe(true);
  });
});

describe('whisperAudioCtx', () => {
  it('never goes below the minimum encoder window', () => {
    expect(whisperAudioCtx(0)).toBe(256);
  });

  it('never goes above the model maximum', () => {
    expect(whisperAudioCtx(60000)).toBe(1500);
  });

  it('returns multiples of 64 between the bounds below the model maximum', () => {
    for (const audioMs of [0, 1000, 4000, 9000, 20000]) {
      const value = whisperAudioCtx(audioMs);

      expect(value % 64).toBe(0);
      expect(value).toBeGreaterThanOrEqual(256);
      expect(value).toBeLessThan(1500);
    }
  });

  it('is non-decreasing as the clip grows', () => {
    const values = [0, 1000, 4000, 9000, 20000, 60000].map(whisperAudioCtx);

    for (let index = 1; index < values.length; index += 1) {
      expect(values[index]).toBeGreaterThanOrEqual(values[index - 1] ?? 0);
    }
  });
});

describe('whisperLanguage', () => {
  it('maps a regional locale to its language code', () => {
    expect(whisperLanguage('en-US')).toBe('en');
  });

  it('maps a Brazilian Portuguese locale to pt', () => {
    expect(whisperLanguage('pt-BR')).toBe('pt');
  });

  it('keeps a supported bare language code', () => {
    expect(whisperLanguage('tr')).toBe('tr');
  });

  it('falls back to auto for an unsupported language', () => {
    expect(whisperLanguage('ja')).toBe('auto');
  });

  it('falls back to auto for an unknown locale', () => {
    expect(whisperLanguage('zz_ZZ')).toBe('auto');
  });
});

describe('cleanWhisperText', () => {
  it('drops a blank-audio marker', () => {
    expect(cleanWhisperText('[BLANK_AUDIO]')).toBe('');
  });

  it('drops music markers and collapses spaces', () => {
    expect(cleanWhisperText(' hello  (music) world ')).toBe('hello world');
  });

  it('drops musical note symbols', () => {
    expect(cleanWhisperText('♪ la ♪')).toBe('la');
  });

  it('drops a starred action description', () => {
    expect(cleanWhisperText('*sighs* ok')).toBe('ok');
  });

  it('leaves a normal sentence with digits unchanged', () => {
    expect(cleanWhisperText('82.4 kilos')).toBe('82.4 kilos');
  });
});

describe('concatInt16', () => {
  it('merges chunks in order', () => {
    const merged = concatInt16([
      new Int16Array([1, 2]),
      new Int16Array([3]),
      new Int16Array([4, 5]),
    ]);

    expect(Array.from(merged)).toEqual([1, 2, 3, 4, 5]);
  });

  it('returns an empty array for no chunks', () => {
    expect(concatInt16([])).toHaveLength(0);
  });
});

describe('base64ToInt16', () => {
  it('decodes little-endian signed samples', () => {
    expect(Array.from(base64ToInt16('AQD/fwCA'))).toEqual([1, 32767, -32768]);
  });

  it('drops an odd trailing byte', () => {
    expect(Array.from(base64ToInt16('AQDA'))).toEqual([1]);
  });
});

describe('findSliceCut', () => {
  it('returns null for a slice under twelve seconds', () => {
    const counts = Array.from({ length: 10 }, () => 1600);
    const rms = Array.from({ length: 10 }, () => 0.1);

    expect(findSliceCut(counts, rms)).toBeNull();
  });

  it('cuts after the quietest chunk inside the last four seconds', () => {
    const counts = Array.from({ length: 130 }, () => 1600);
    const rms = Array.from({ length: 130 }, () => 0.1);
    rms[100] = 0.0001;

    expect(findSliceCut(counts, rms)).toBe(101);
  });

  it('ignores a quiet chunk that sits before the last four seconds', () => {
    const counts = Array.from({ length: 130 }, () => 1600);
    const rms = Array.from({ length: 130 }, () => 0.1);
    rms[10] = 0.0001;

    const cut = findSliceCut(counts, rms);

    expect(cut).not.toBe(11);
    expect(cut).toBeGreaterThan(90);
    expect(cut).toBeLessThanOrEqual(130);
  });

  it('never keeps more chunks than the slice holds', () => {
    const counts = Array.from({ length: 130 }, () => 1600);
    const rms = Array.from({ length: 130 }, () => 0.1);

    expect(findSliceCut(counts, rms)).toBeLessThanOrEqual(counts.length);
  });
});
